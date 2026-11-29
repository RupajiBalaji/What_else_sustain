import { test, expect } from '@playwright/test'

test.describe('CRM Subsidy 50% Switch Check (R3-4)', () => {
  test('setting CRM subsidy to 50% in Settings halves Happy Seeder hire cost (-₹3,500) and ends Season 1 at ₹14,469', async ({ page }) => {
    test.setTimeout(120000)

    await page.route('**/api/**', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ status: 'ok' })
      })
    })

    await page.addInitScript(() => {
      try { localStorage.clear() } catch {}
      try { sessionStorage.clear() } catch {}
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

    const choicePanel = page.locator('[data-testid="in-world-choice-panel"]')
    await choicePanel.waitFor({ state: 'visible', timeout: 30000 })

    // Open Settings and select 50% Individual CRM subsidy
    await page.locator('[data-testid="settings-toggle-button"]').click({ force: true })
    const subsidySelect = page.locator('[data-testid="crm-subsidy-select"]')
    await subsidySelect.waitFor({ state: 'visible', timeout: 10000 })
    await subsidySelect.selectOption('individual_50')
    const closeSettingsBtn = page.locator('button[aria-label="Close settings"]').first()
    await closeSettingsBtn.scrollIntoViewIfNeeded()
    await closeSettingsBtn.click()
    await subsidySelect.waitFor({ state: 'hidden', timeout: 5000 })

    // Play Happy Seeder
    await page.locator('[data-testid="choice-option-happy_seeder"]').click({ force: true })
    const confirmBtn = page.locator('[data-testid="confirm-choice-button"]')
    await confirmBtn.waitFor({ state: 'visible', timeout: 10000 })
    await confirmBtn.click({ force: true })

    // Verify the hire cost card shows -₹3,500 (50% of ₹7,000)
    const callout = page.locator('[data-testid="consequence-callout-card"]')
    await callout.waitFor({ state: 'visible', timeout: 10000 })
    await expect(callout).toContainText('-₹3,500')

    // Continue to Season Report and verify ending money matches scripts/balance-sim.js (₹14,469)
    const continueBtn = page.locator('[data-testid="continue-to-report-button"]')
    await continueBtn.waitFor({ state: 'visible', timeout: 45000 })
    await continueBtn.click({ force: true })

    const reportReplayBtn = page.locator('[data-testid="season-report-replay-button"], button:has-text("Replay")').first()
    await reportReplayBtn.waitFor({ state: 'visible', timeout: 10000 })

    const finalMoney = await page.evaluate(() => window.__wes_debug?.getPersistentState?.()?.money)
    expect(finalMoney).toBe(14469)
  })
})
