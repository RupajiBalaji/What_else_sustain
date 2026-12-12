import { test, expect } from '@playwright/test'
import path from 'path'
import { countPixelDiffNear, isSprayMistPixel } from './helpers/pixelCheck.js'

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

test.describe('Compost Pile-by-Pile Tour (Round 11 T2 & T4)', () => {
  test('T2 & T4: sprayOrigin tracks handPos (< 0.6m), piles spray one-by-one within 2.5m, unvisited unchanged, screenshots captured', async ({ page }) => {
    await startToDecision(page)

    const vp = page.viewportSize()
    const vpTag = `${vp.width}x${vp.height}`

    await page.locator('[data-testid="choice-option-compost"]').click({ force: true })
    const confirmBtn = page.locator('[data-testid="confirm-choice-button"]')
    await confirmBtn.waitFor({ state: 'visible', timeout: 10000 })
    await confirmBtn.click({ force: true })

    let prevDone = []
    let expectedOrder = null
    const doneOrder = []
    let tookSprayShot = false
    let tookMidTourShot = false
    let sawActiveSprayCheck = false
    let sprayShotPos = null

    for (let i = 0; i < 140; i++) {
      const snap = await page.evaluate(() => ({
        tour: window.__wes_debug?.getPileTourState?.() || null,
        continueVisible: Boolean(document.querySelector('[data-testid="continue-to-report-button"]'))
      }))

      if (snap.tour?.piles?.length) {
        if (!expectedOrder) expectedOrder = snap.tour.piles.map((p) => p.id)

        const actingPile = snap.tour.piles.find((p) => p.status === 'acting')
        if (actingPile) {
          sawActiveSprayCheck = true
          const h = snap.tour.handPos
          const s = snap.tour.sprayOrigin
          const nozzleDist = Math.hypot(s[0] - h[0], s[1] - h[1], s[2] - h[2])
          expect(nozzleDist, `sprayOrigin must stay within 0.6m of handPos (got ${nozzleDist.toFixed(3)}m)`).toBeLessThan(0.6)

          const coords = PILE_COORDS[actingPile.id]
          const fPos = snap.tour.farmerPos
          const farmerDist = Math.hypot(coords[0] - fPos[0], coords[1] - fPos[1])
          expect(farmerDist, `Farmer must be within 2.5m while spraying ${actingPile.id} (got ${farmerDist.toFixed(2)}m)`).toBeLessThanOrEqual(2.5)

          if (!tookSprayShot && actingPile.id === expectedOrder[0]) {
            tookSprayShot = true
            const targetId = actingPile.id
            const deadline = Date.now() + 5000
            let pos = null
            while (Date.now() < deadline) {
              pos = await page.evaluate((id) => window.__wes_debug?.getIgnitedPileScreenPos?.(id) || null, targetId)
              if (pos?.inFrustum) break
              await page.waitForTimeout(120)
            }
            expect(pos?.inFrustum, `Actively sprayed pile ${targetId} stayed off-screen for 5s`).toBe(true)
            await page.screenshot({ path: path.join('tests/screenshots', `${vpTag}-r11-compost-spray.png`) })
            sprayShotPos = await page.evaluate((id) => window.__wes_debug?.getIgnitedPileScreenPos?.(id) || null, targetId) || pos
            await page.evaluate(() => {
              if (!window.__wes_debug) window.__wes_debug = {}
              window.__wes_debug.disableTourEffects = true
              return new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))
            })
            await page.screenshot({ path: path.join('tests/screenshots', `${vpTag}-r11-compost-spray-off.png`) })
            await page.evaluate(() => {
              if (window.__wes_debug) window.__wes_debug.disableTourEffects = false
            })
          }
        }

        // Verify unvisited piles remain unchanged (sprayProgress === 0)
        for (const p of snap.tour.piles) {
          if (p.status === 'waiting') {
            expect(p.sprayProgress, `Unvisited pile ${p.id} must have sprayProgress === 0`).toBe(0)
          }
        }

        const currentDone = snap.tour.piles.filter((p) => p.acted).map((p) => p.id)
        if (currentDone.length > prevDone.length) {
          const newlyDone = currentDone.filter((id) => !prevDone.includes(id))
          expect(newlyDone.length, 'Piles must be sprayed one at a time').toBeLessThanOrEqual(1)
          for (const id of newlyDone) doneOrder.push(id)
          prevDone = currentDone
        }

        if (!tookMidTourShot && currentDone.length >= 2 && currentDone.length <= 5) {
          tookMidTourShot = true
          await page.screenshot({ path: path.join('tests/screenshots', `${vpTag}-r11-compost-midtour.png`) })
        }
      }

      if (snap.continueVisible) break
      await page.waitForTimeout(250)
    }

    await page.locator('[data-testid="continue-to-report-button"]').waitFor({ state: 'visible', timeout: 15000 })
    expect(sawActiveSprayCheck, 'Must observe active spraying state').toBe(true)
    expect(doneOrder, 'Sprayed order must match nearest-neighbour order').toEqual(expectedOrder)
    expect(doneOrder.length, 'All 8 piles must be sprayed').toBe(8)
    expect(tookSprayShot, 'Spray screenshot must be captured').toBe(true)
    expect(tookMidTourShot, 'Mid compost tour screenshot must be captured').toBe(true)

    // C3: Differential spray check (effect ON vs effect OFF at the sprayed pile)
    if (sprayShotPos) {
      const onPath = path.join('tests/screenshots', `${vpTag}-r11-compost-spray.png`)
      const offPath = path.join('tests/screenshots', `${vpTag}-r11-compost-spray-off.png`)
      const radiusPx = Math.min(180, Math.round((page.viewportSize()?.width || 1366) * 0.28))
      const sprayDiff = countPixelDiffNear(onPath, offPath, sprayShotPos.x, sprayShotPos.y, radiusPx, isSprayMistPixel)
      expect(sprayDiff, `Expected >= 10 differential spray pixels near pile (${sprayShotPos.x},${sprayShotPos.y}), got ${sprayDiff}`).toBeGreaterThanOrEqual(10)
    }
  })

  test('R12-3 NEGATIVE CONTROL: disabling spray effect in both shots yields near-zero diff', async ({ page }) => {
    await startToDecision(page)
    await page.evaluate(() => {
      if (!window.__wes_debug) window.__wes_debug = {}
      window.__wes_debug.disableTourEffects = true
    })
    await page.locator('[data-testid="choice-option-compost"]').click({ force: true })
    await page.locator('[data-testid="confirm-choice-button"]').click({ force: true })
    let actNegId = null
    for (let i = 0; i < 40; i++) {
      const tour = await page.evaluate(() => window.__wes_debug?.getPileTourState?.() || null)
      const act = tour?.piles?.find((p) => p.status === 'acting')
      if (act) { actNegId = act.id; break }
      await page.waitForTimeout(250)
    }
    const shotA = path.join('tests/screenshots', 'r12-compost-neg-ctrl-a.png')
    const shotB = path.join('tests/screenshots', 'r12-compost-neg-ctrl-b.png')
    const pileScreen = await page.evaluate((id) => window.__wes_debug?.getIgnitedPileScreenPos?.(id) || null, actNegId)
    await page.screenshot({ path: shotA })
    await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))))
    await page.screenshot({ path: shotB })
    expect(pileScreen).toBeTruthy()
    const radiusPx = Math.min(180, Math.round((page.viewportSize()?.width || 1366) * 0.28))
    const sprayDiff = countPixelDiffNear(shotA, shotB, pileScreen.x, pileScreen.y, radiusPx, isSprayMistPixel)
    expect(sprayDiff, `With disableTourEffects=true in both shots, differential spray count (${sprayDiff}) must be < 10`).toBeLessThan(10)
  })

  test('T2 & R12-1 NEGATIVE CONTROL: freezeTourWalking=true leaves unvisited piles unchanged for 100s', async ({ page }) => {
    test.setTimeout(150000)
    await startToDecision(page)
    await page.evaluate(() => {
      if (!window.__wes_debug) window.__wes_debug = {}
      window.__wes_debug.freezeTourWalking = true
    })

    await page.locator('[data-testid="choice-option-compost"]').click({ force: true })
    const confirmBtn = page.locator('[data-testid="confirm-choice-button"]')
    await confirmBtn.waitFor({ state: 'visible', timeout: 10000 })
    await confirmBtn.click({ force: true })

    await page.waitForTimeout(100000)
    const tour = await page.evaluate(() => window.__wes_debug?.getPileTourState?.() || null)
    expect(tour, 'Tour state must exist').toBeTruthy()
    const actedCount = tour.piles.filter((p) => p.acted).length
    expect(actedCount, `With freezeTourWalking=true, unvisited piles must remain unchanged after 100s (acted=${actedCount})`).toBe(0)
    for (const p of tour.piles) {
      expect(p.sprayProgress, `Pile ${p.id} must remain unchanged at sprayProgress=0`).toBe(0)
    }
    await expect(page.locator('[data-testid="skip-tour-button"]')).toBeVisible()
  })
})
