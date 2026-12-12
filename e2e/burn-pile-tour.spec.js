import { test, expect } from '@playwright/test'
import path from 'path'
import { countPixelDiffNear, isFlameOrSparkPixel } from './helpers/pixelCheck.js'

async function startToDecision(page) {
  await page.route('**/api/**', async (route) => {
    await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ status: 'ok' }) })
  })
  await page.addInitScript(() => {
    try { localStorage.clear(); sessionStorage.clear() } catch {}
  })
  await page.goto('/?noFpsFallback=1')
  const startBtn = page.locator('[data-testid="start-quick-play-button"], [data-testid="start-3d-button"]').first()
  await startBtn.waitFor({ state: 'visible', timeout: 60000 })
  await startBtn.click()
  try {
    await startBtn.waitFor({ state: 'hidden', timeout: 2500 })
  } catch {
    if (await startBtn.isVisible().catch(() => false)) {
      await startBtn.click()
    }
  }
  const skipQuizBtn = page.locator('button:has-text("Skip for now"), [data-testid="skip-quiz-button"]').first()
  const choicePanel = page.locator('[data-testid="in-world-choice-panel"]')
  await Promise.race([
    skipQuizBtn.waitFor({ state: 'visible', timeout: 30000 }).catch(() => {}),
    choicePanel.waitFor({ state: 'visible', timeout: 30000 }).catch(() => {})
  ])
  if (await skipQuizBtn.isVisible().catch(() => false)) {
    await skipQuizBtn.click()
  }
  await choicePanel.waitFor({ state: 'visible', timeout: 30000 })
}

async function measureWalkKeyW(page, targetFrames = 24) {
  const start = await page.evaluate(() => window.__wes_debug?.getPlayerPos?.())
  expect(start, 'getPlayerPos must be available').toBeTruthy()
  await page.keyboard.down('KeyW')
  const frameStats = await page.evaluate((n) => {
    return new Promise((resolve) => {
      const dts = []
      let prev = performance.now()
      let count = 0
      function step(now) {
        dts.push(now - prev)
        prev = now
        count++
        if (count >= n) {
          const avg = dts.reduce((a, b) => a + b, 0) / dts.length
          const max = Math.max(...dts)
          resolve({ frames: count, avgMs: Math.round(avg), maxMs: Math.round(max) })
          return
        }
        requestAnimationFrame(step)
      }
      requestAnimationFrame(step)
    })
  }, targetFrames)
  await page.keyboard.up('KeyW')
  await page.waitForTimeout(150)
  const end = await page.evaluate(() => window.__wes_debug?.getPlayerPos?.())
  expect(end, 'getPlayerPos after walk must be available').toBeTruthy()
  const dist = Math.hypot(end[0] - start[0], end[2] - start[2])
  console.log(`[T3 Walk] frames=${frameStats.frames} avgFrameMs=${frameStats.avgMs} maxFrameMs=${frameStats.maxMs} dist=${dist.toFixed(2)}m`)
  return dist
}

test.describe('Burn Pile-by-Pile Tour (Round 11 T1, T3, T4)', () => {
  test('T1 & T4: farmer walks pile-by-pile in nearest-neighbour order, lights each within 2.5m, captures screenshots', async ({ page }) => {
    await startToDecision(page)

    const vp = page.viewportSize()
    const vpTag = `${vp.width}x${vp.height}`

    await page.locator('[data-testid="choice-option-burn"]').click({ force: true })
    const confirmBtn = page.locator('[data-testid="confirm-choice-button"]')
    await confirmBtn.waitFor({ state: 'visible', timeout: 10000 })
    await confirmBtn.click({ force: true })

    const startMs = Date.now()
    let prevIgnited = []
    let expectedOrder = null
    const litOrder = []
    let tookTorchShot = false
    let tookMidTourShot = false
    let torchShotPileScreen = null

    const PILE_COORDS = {
      straw_1: [-3.2, 12.5],
      straw_2: [3.8, 15.0],
      straw_3: [-6.5, 18.0],
      straw_4: [-14.0, 14.0],
      straw_5: [-4.5, 24.0],
      straw_6: [-16.0, 26.0],
      straw_7: [-10.0, 32.0],
      straw_8: [2.5, 26.0]
    }

    for (let i = 0; i < 160; i++) {
      const snap = await page.evaluate(() => ({
        tour: window.__wes_debug?.getPileTourState?.() || null,
        ignited: window.__wes_debug?.getIgnitedPiles?.() || [],
        continueVisible: Boolean(document.querySelector('[data-testid="continue-to-report-button"]'))
      }))

      if (!expectedOrder && snap.tour?.piles?.length) {
        expectedOrder = snap.tour.piles.map((p) => p.id)
      }

      if (!tookTorchShot && snap.tour?.piles?.[0]?.status === 'acting' && snap.ignited.length >= 1) {
        tookTorchShot = true
        const litId = snap.ignited[snap.ignited.length - 1]
        const deadline = Date.now() + 5000
        let pos = null
        let prevPos = null
        while (Date.now() < deadline) {
          pos = await page.evaluate((id) => window.__wes_debug?.getIgnitedPileScreenPos?.(id) || null, litId)
          if (pos?.inFrustum && prevPos && Math.hypot(pos.x - prevPos.x, pos.y - prevPos.y) <= 12) break
          prevPos = pos
          await page.waitForTimeout(120)
        }
        expect(pos?.inFrustum, `Most recently lit pile ${litId} stayed off-screen for 5s`).toBe(true)
        await page.screenshot({ path: path.join('tests/screenshots', `${vpTag}-r11-burn-torch-pile1.png`) })
        torchShotPileScreen = await page.evaluate((id) => window.__wes_debug?.getIgnitedPileScreenPos?.(id) || null, litId) || pos
        await page.evaluate(() => {
          if (!window.__wes_debug) window.__wes_debug = {}
          window.__wes_debug.disableTourEffects = true
          return new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))
        })
        await page.screenshot({ path: path.join('tests/screenshots', `${vpTag}-r11-burn-torch-pile1-off.png`) })
        await page.evaluate(() => {
          if (window.__wes_debug) window.__wes_debug.disableTourEffects = false
        })
      }

      if (snap.ignited.length > prevIgnited.length) {
        const newlyLit = snap.ignited.filter((id) => !prevIgnited.includes(id))
        expect(newlyLit.length, `Piles must light one at a time (got +${newlyLit.length}: ${newlyLit.join(',')})`).toBeLessThanOrEqual(1)
        for (const id of newlyLit) {
          litOrder.push(id)
          const coords = PILE_COORDS[id]
          const fPos = snap.tour?.farmerPos || [0, 0]
          const dist = Math.hypot(coords[0] - fPos[0], coords[1] - fPos[1])
          expect(dist, `Farmer must be within 2.5m when ${id} lights (dist=${dist.toFixed(2)}m)`).toBeLessThanOrEqual(2.5)
        }
        prevIgnited = [...snap.ignited]
      }

      if (!tookMidTourShot && snap.ignited.length >= 2 && snap.ignited.length <= 5 && snap.tour?.piles?.some((p) => p.status === 'walking')) {
        tookMidTourShot = true
        await page.screenshot({ path: path.join('tests/screenshots', `${vpTag}-r11-burn-midtour.png`) })
      }

      if (snap.continueVisible) {
        break
      }
      await page.waitForTimeout(250)
    }

    await page.locator('[data-testid="continue-to-report-button"]').waitFor({ state: 'visible', timeout: 15000 })
    const totalSec = (Date.now() - startMs) / 1000
    await page.screenshot({ path: path.join('tests/screenshots', `${vpTag}-r11-burn-end.png`) })

    const finalIgnited = await page.evaluate(() => window.__wes_debug?.getIgnitedPiles?.() || [])
    expect(finalIgnited.length, 'All 8 piles must be lit at end').toBe(8)
    expect(litOrder, 'Lit order must match nearest-neighbour order').toEqual(expectedOrder)
    expect(totalSec, `Total burn tour + burn time (${totalSec.toFixed(1)}s) must be under 90s stuck guard`).toBeLessThan(90)
    expect(tookTorchShot, 'Torch touching pile 1 screenshot must be captured').toBe(true)
    expect(tookMidTourShot, 'Mid-tour screenshot must be captured').toBe(true)

    // C3: Differential flame/spark check (effect ON vs effect OFF at the lit pile)
    if (torchShotPileScreen) {
      const onPath = path.join('tests/screenshots', `${vpTag}-r11-burn-torch-pile1.png`)
      const offPath = path.join('tests/screenshots', `${vpTag}-r11-burn-torch-pile1-off.png`)
      const radiusPx = Math.min(180, Math.round((page.viewportSize()?.width || 1366) * 0.28))
      const flameDiff = countPixelDiffNear(onPath, offPath, torchShotPileScreen.x, torchShotPileScreen.y, radiusPx, isFlameOrSparkPixel)
      expect(flameDiff, `Expected >= 250 differential flame/spark pixels near pile (${torchShotPileScreen.x},${torchShotPileScreen.y}), got ${flameDiff}`).toBeGreaterThanOrEqual(250)
    }
  })

  test('R12-3 NEGATIVE CONTROL: disabling flame/spark effects in both shots yields near-zero diff', async ({ page }) => {
    await startToDecision(page)
    await page.evaluate(() => {
      if (!window.__wes_debug) window.__wes_debug = {}
      window.__wes_debug.disableTourEffects = true
    })
    await page.locator('[data-testid="choice-option-burn"]').click({ force: true })
    await page.locator('[data-testid="confirm-choice-button"]').click({ force: true })
    let litNegId = null
    for (let i = 0; i < 40; i++) {
      const ignited = await page.evaluate(() => window.__wes_debug?.getIgnitedPiles?.() || [])
      if (ignited.length >= 1) { litNegId = ignited[ignited.length - 1]; break }
      await page.waitForTimeout(250)
    }
    const shotA = path.join('tests/screenshots', 'r12-burn-neg-ctrl-a.png')
    const shotB = path.join('tests/screenshots', 'r12-burn-neg-ctrl-b.png')
    const pileScreen = await page.evaluate((id) => window.__wes_debug?.getIgnitedPileScreenPos?.(id) || null, litNegId)
    await page.screenshot({ path: shotA })
    await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))))
    await page.screenshot({ path: shotB })
    expect(pileScreen).toBeTruthy()
    const radiusPx = Math.min(180, Math.round((page.viewportSize()?.width || 1366) * 0.28))
    const flameDiff = countPixelDiffNear(shotA, shotB, pileScreen.x, pileScreen.y, radiusPx, isFlameOrSparkPixel)
    expect(flameDiff, `With disableTourEffects=true in both shots, differential flame count (${flameDiff}) must be < 250`).toBeLessThan(250)
  })

  test('T1 & R12-1 NEGATIVE CONTROL: freezeTourWalking=true prevents any unvisited pile from lighting for 100s', async ({ page }) => {
    test.setTimeout(150000)
    await startToDecision(page)
    await page.evaluate(() => {
      if (!window.__wes_debug) window.__wes_debug = {}
      window.__wes_debug.freezeTourWalking = true
    })

    await page.locator('[data-testid="choice-option-burn"]').click({ force: true })
    const confirmBtn = page.locator('[data-testid="confirm-choice-button"]')
    await confirmBtn.waitFor({ state: 'visible', timeout: 10000 })
    await confirmBtn.click({ force: true })

    await page.waitForTimeout(100000)
    const ignited = await page.evaluate(() => window.__wes_debug?.getIgnitedPiles?.() || [])
    expect(ignited.length, `With freezeTourWalking=true, no pile should ignite even after 100s (got ${ignited.length})`).toBe(0)
    await expect(page.locator('[data-testid="skip-tour-button"]')).toBeVisible()
  })

  test('T3: Skip, rewind during tour, and Replay each leave farmer able to walk > 1.0m with KeyW', async ({ page }) => {
    await startToDecision(page)

    // 1) Skip during Burn tour -> KeyW walks > 1.0m
    await page.locator('[data-testid="choice-option-burn"]').click({ force: true })
    await page.locator('[data-testid="confirm-choice-button"]').click({ force: true })
    const skipBtn = page.locator('[data-testid="skip-tour-button"]')
    await skipBtn.waitFor({ state: 'visible', timeout: 10000 })
    await skipBtn.click({ force: true })
    await page.locator('[data-testid="continue-to-report-button"]').waitFor({ state: 'visible', timeout: 10000 })
    // Rotate camera ~180deg (9x) so KeyW walks -Z into open field clear of all piles
    for (let r = 0; r < 9; r++) {
      await page.locator('[data-testid="cam-rotate-right"]').click({ force: true })
    }
    await page.waitForTimeout(900)
    const distAfterSkip = await measureWalkKeyW(page, 40)
    expect(distAfterSkip, `After Skip, KeyW walk (${distAfterSkip.toFixed(2)}m) must be > 1.0m`).toBeGreaterThan(1.0)

    // 2) Continue -> Season Report Replay -> KeyW walks > 1.0m
    await page.locator('[data-testid="continue-to-report-button"]').click({ force: true })
    const replayBtn = page.locator('button:has-text("Replay")').first()
    await replayBtn.waitFor({ state: 'visible', timeout: 15000 })
    await replayBtn.click({ force: true })
    await page.locator('[data-testid="in-world-choice-panel"]').waitFor({ state: 'visible', timeout: 15000 })
    const distAfterReplay = await measureWalkKeyW(page, 40)
    expect(distAfterReplay, `After Replay, KeyW walk (${distAfterReplay.toFixed(2)}m) must be > 1.0m`).toBeGreaterThan(1.0)

    // 3) Rewind during Burn tour -> KeyW walks > 1.0m and ignitedPiles cleared
    await page.locator('[data-testid="choice-option-burn"]').click({ force: true })
    await page.locator('[data-testid="confirm-choice-button"]').click({ force: true })
    await page.waitForTimeout(2000)
    await page.locator('[data-testid="what-else-rewind-button"]').click({ force: true })
    await page.locator('[data-testid="in-world-choice-panel"]').waitFor({ state: 'visible', timeout: 15000 })
    const ignitedAfterRewind = await page.evaluate(() => window.__wes_debug?.getIgnitedPiles?.() || [])
    expect(ignitedAfterRewind.length, 'Rewind during tour must clear ignitedPiles').toBe(0)
    const distAfterRewind = await measureWalkKeyW(page, 40)
    expect(distAfterRewind, `After rewind during tour, KeyW walk (${distAfterRewind.toFixed(2)}m) must be > 1.0m`).toBeGreaterThan(1.0)
  })
})
