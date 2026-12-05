import { test, expect } from '@playwright/test'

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

async function measureWalkKeyW(page, holdMs = 3000) {
  const start = await page.evaluate(() => window.__wes_debug?.getPlayerPos?.())
  expect(start, 'getPlayerPos must be available').toBeTruthy()
  await page.keyboard.down('KeyW')
  await page.waitForTimeout(holdMs)
  await page.keyboard.up('KeyW')
  await page.waitForTimeout(150)
  const end = await page.evaluate(() => window.__wes_debug?.getPlayerPos?.())
  expect(end, 'getPlayerPos after walk must be available').toBeTruthy()
  return Math.hypot(end[0] - start[0], end[2] - start[2])
}

async function triggerBurnAndWaitEnd(page) {
  await page.locator('[data-testid="choice-option-burn"]').click({ force: true })
  const confirmBtn = page.locator('[data-testid="confirm-choice-button"]')
  await confirmBtn.waitFor({ state: 'visible', timeout: 10000 })
  await confirmBtn.click({ force: true })
  await page.locator('[data-testid="continue-to-report-button"]').waitFor({ state: 'visible', timeout: 45000 })
}

test.describe('Walk After Rewind, Next Season & Replay (Round 9 T1)', () => {
  test('farmer moves > 1.0m at S1 decision, after rewind, after Next Season, and after Replay; negative control blocks walk when Settings open; setPlayerPos persists', async ({ page }) => {
    await startToDecision(page)

    // (a) Season 1 decision walk
    const distS1 = await measureWalkKeyW(page, 3000)
    expect(distS1, `(a) S1 decision walk distance (${distS1.toFixed(2)}m) must be > 1.0m`).toBeGreaterThan(1.0)

    // Teleport persistence check: setPlayerPos is NOT undone by a re-render within 1s
    await page.evaluate(() => window.__wes_debug?.setPlayerPos?.([2.5, 0, 12.0]))
    await page.waitForTimeout(1000)
    const afterTeleport = await page.evaluate(() => window.__wes_debug?.getPlayerPos?.())
    const teleportDrift = Math.hypot(afterTeleport[0] - 2.5, afterTeleport[2] - 12.0)
    expect(teleportDrift, `setPlayerPos must persist for >= 1s (drift=${teleportDrift.toFixed(3)}m)`).toBeLessThan(0.2)

    // NEGATIVE CONTROL: with Settings drawer open, pressing KeyW must NOT move farmer
    await page.locator('[data-testid="settings-toggle-button"]').click({ force: true })
    await page.locator('[data-testid="settings-drawer"]').waitFor({ state: 'visible', timeout: 5000 })
    const distBlocked = await measureWalkKeyW(page, 1500)
    expect(distBlocked, `Negative control: Settings open must block walk (got ${distBlocked.toFixed(3)}m)`).toBeLessThan(0.15)
    await page.locator('[data-testid="settings-drawer"] button[aria-label="Close settings"]').click({ force: true })
    await page.locator('[data-testid="settings-drawer"]').waitFor({ state: 'hidden', timeout: 5000 })

    // (b) Burn -> What else? (rewind) -> walk at decision
    await triggerBurnAndWaitEnd(page)
    await page.locator('[data-testid="what-else-rewind-button"]').click({ force: true })
    await page.locator('[data-testid="in-world-choice-panel"]').waitFor({ state: 'visible', timeout: 15000 })
    const distRewind = await measureWalkKeyW(page, 3000)
    expect(distRewind, `(b) After rewind walk distance (${distRewind.toFixed(2)}m) must be > 1.0m`).toBeGreaterThan(1.0)

    // (c) Burn -> Continue -> Next Season -> skip sowing -> Season 2 decision walk
    await triggerBurnAndWaitEnd(page)
    await page.locator('[data-testid="continue-to-report-button"]').click({ force: true })
    const nextBtn = page.locator('[data-testid="next-season-button"]')
    await nextBtn.waitFor({ state: 'visible', timeout: 15000 })
    await nextBtn.click({ force: true })

    // Skip post-check quiz if shown
    const skipPost = page.locator('button:has-text("Skip for now"), [data-testid="skip-quiz-button"]').first()
    try {
      await skipPost.waitFor({ state: 'visible', timeout: 3000 })
      await skipPost.click({ force: true })
    } catch {}

    // Skip sowing via UI button to enter Season 2 decision
    const skipSowingBtn = page.locator('[data-testid="jump-to-decisions-sowing-btn"]')
    await skipSowingBtn.waitFor({ state: 'visible', timeout: 10000 })
    await skipSowingBtn.click({ force: true })
    await page.locator('[data-testid="in-world-choice-panel"]').waitFor({ state: 'visible', timeout: 15000 })

    const distS2 = await measureWalkKeyW(page, 3000)
    expect(distS2, `(c) Season 2 decision walk distance (${distS2.toFixed(2)}m) must be > 1.0m`).toBeGreaterThan(1.0)

    // (d) Burn -> Continue -> Season Report Replay -> walk at decision
    await triggerBurnAndWaitEnd(page)
    await page.locator('[data-testid="continue-to-report-button"]').click({ force: true })
    const replayBtn = page.locator('button:has-text("Replay")').first()
    await replayBtn.waitFor({ state: 'visible', timeout: 15000 })
    await replayBtn.click({ force: true })
    await page.locator('[data-testid="in-world-choice-panel"]').waitFor({ state: 'visible', timeout: 15000 })

    const distReplay = await measureWalkKeyW(page, 3000)
    expect(distReplay, `(d) After Season Report Replay walk distance (${distReplay.toFixed(2)}m) must be > 1.0m`).toBeGreaterThan(1.0)
  })
})
