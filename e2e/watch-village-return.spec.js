import { test, expect } from '@playwright/test'
import path from 'path'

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
  const skipQuizBtn = page.locator('button:has-text("Skip for now"), [data-testid="skip-quiz-button"]').first()
  try {
    await skipQuizBtn.waitFor({ state: 'visible', timeout: 4000 })
    await skipQuizBtn.click()
  } catch {}
  await page.locator('[data-testid="in-world-choice-panel"]').waitFor({ state: 'visible', timeout: 30000 })
}

async function triggerBurnAndWatchVillage(page) {
  await page.locator('[data-testid="choice-option-burn"]').click({ force: true })
  const confirmBtn = page.locator('[data-testid="confirm-choice-button"]')
  await confirmBtn.waitFor({ state: 'visible', timeout: 10000 })
  await confirmBtn.click({ force: true })
  const watchBtn = page.locator('[data-testid="watch-village-button"]')
  await watchBtn.waitFor({ state: 'visible', timeout: 120000 })
  await watchBtn.click({ force: true })
}

async function getLookTargetMetrics(page) {
  return await page.evaluate(() => {
    const pose = window.__wes_debug?.getCameraPose?.()
    const p = window.__wes_debug?.getPlayerPos?.()
    if (!pose?.target || !p) return null
    const px = Array.isArray(p) ? p[0] : p.x
    const py = Array.isArray(p) ? p[1] : p.y
    const pz = Array.isArray(p) ? p[2] : p.z
    const dx = pose.target[0] - px
    const dy = pose.target[1] - (py + 1.4)
    const dz = pose.target[2] - pz
    const distToFarmer = Math.hypot(dx, dy, dz)
    const distToVillage = Math.hypot(pose.target[0] - (-3.5), pose.target[1] - 2.0, pose.target[2] - 44.0)
    const farmerScreen = window.__wes_debug?.getFarmerScreenPos?.()
    return { distToFarmer, distToVillage, camDist: pose.distance, farmerScreen }
  })
}

test.describe('Watch the Village Camera Return (Round 8)', () => {
  test('1 & 4: after 8s timer expiry camera returns to farmer; negative control proves lock within 3m of village during watch', async ({ page }) => {
    test.setTimeout(180000)
    await startToDecision(page)
    await triggerBurnAndWatchVillage(page)

    // Negative control: at 1.5s during Watch the village, look target MUST be within 3m of village (-3.5, 2, 44)
    await page.waitForTimeout(1500)
    const duringMetrics = await getLookTargetMetrics(page)
    expect(duringMetrics).toBeTruthy()
    expect(duringMetrics.distToVillage, 'Negative control: during watch must lock within 3m of village (-3.5, 2, 44)').toBeLessThan(3.0)

    // Wait past 6s watch timer (8s total -> +6.5s more)
    await page.waitForTimeout(7000)
    const afterMetrics = await getLookTargetMetrics(page)
    expect(afterMetrics).toBeTruthy()
    expect(afterMetrics.distToFarmer, 'After 8s, look target must return within 2.5m of farmer').toBeLessThan(2.5)
    expect(afterMetrics.camDist, 'After 8s, camera distance must be below 8').toBeLessThan(8)
  })

  test('2 & 5: Continue before timer ends -> Next Season -> decision screen has farmer in frame and look target < 2.5m', async ({ page }, testInfo) => {
    test.setTimeout(180000)
    await startToDecision(page)
    await triggerBurnAndWatchVillage(page)

    await page.waitForTimeout(1200)
    await page.locator('[data-testid="continue-to-report-button"]').click({ force: true })

    const nextSeasonBtn = page.locator('[data-testid="next-season-button"], button:has-text("Next Season")').first()
    await nextSeasonBtn.waitFor({ state: 'visible', timeout: 15000 })
    await nextSeasonBtn.click({ force: true })

    // Skip post-check quiz if shown
    const skipPost = page.locator('button:has-text("Skip for now"), [data-testid="skip-quiz-button"]').first()
    try {
      await skipPost.waitFor({ state: 'visible', timeout: 3000 })
      await skipPost.click({ force: true })
    } catch {}

    // Advance Season 2 sowing/growing -> decision
    await page.waitForTimeout(400)
    await page.evaluate(() => window.__WES_SEASON_MACHINE__?.jumpToDecisionPhase?.(true))

    await page.locator('[data-testid="in-world-choice-panel"]').waitFor({ state: 'visible', timeout: 15000 })
    await page.waitForTimeout(1200)

    const metrics = await getLookTargetMetrics(page)
    expect(metrics).toBeTruthy()
    expect(metrics.distToFarmer, 'Next season decision look target must be within 2.5m of farmer').toBeLessThan(2.5)
    expect(metrics.farmerScreen?.inFrustum, 'Farmer must be visible in frame on next season decision').toBe(true)

    const vp = page.viewportSize()
    await page.screenshot({ path: path.join('tests', 'screenshots', `${vp.width}x${vp.height}-r8-next-season.png`) })
  })

  test('3: What else? (rewind) during Watch the village returns look target within 2.5m of farmer', async ({ page }) => {
    test.setTimeout(180000)
    await startToDecision(page)
    await triggerBurnAndWatchVillage(page)

    await page.waitForTimeout(1200)
    await page.locator('[data-testid="rewind-button"], button:has-text("What else?")').first().click({ force: true })
    await page.locator('[data-testid="in-world-choice-panel"]').waitFor({ state: 'visible', timeout: 25000 })
    await page.waitForTimeout(1200)

    const metrics = await getLookTargetMetrics(page)
    expect(metrics).toBeTruthy()
    expect(metrics.distToFarmer, 'After rewind, look target must be within 2.5m of farmer').toBeLessThan(2.5)
  })
})
