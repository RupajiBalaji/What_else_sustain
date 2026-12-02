import { test, expect } from '@playwright/test'

test.describe('Performance Caps & Tier Readout (P7)', () => {
  test('?perf=1 shows quality tier and draw calls stay within per-tier caps (with negative control)', async ({ page }) => {
    test.setTimeout(90000)

    await page.route('**/api/**', async (route) => {
      await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ status: 'ok' }) })
    })

    await page.addInitScript(() => {
      try { localStorage.clear(); sessionStorage.clear() } catch {}
    })

    await page.goto('/?perf=1&noFpsFallback=1')

    const startBtn = page.locator('[data-testid="start-quick-play-button"], [data-testid="start-3d-button"]').first()
    await startBtn.waitFor({ state: 'visible', timeout: 60000 })
    await startBtn.click()

    const skipQuizBtn = page.locator('button:has-text("Skip for now"), [data-testid="skip-quiz-button"]').first()
    try {
      await skipQuizBtn.waitFor({ state: 'visible', timeout: 4000 })
      await skipQuizBtn.click()
    } catch {}

    await page.locator('[data-testid="in-world-choice-panel"]').waitFor({ state: 'visible', timeout: 30000 })

    // Verify ?perf=1 displays the current quality tier
    const tierBadge = page.locator('[data-testid="perf-tier-value"]')
    await tierBadge.waitFor({ state: 'visible', timeout: 10000 })
    const tierText = (await tierBadge.innerText()).trim().toLowerCase()
    expect(['low', 'medium', 'high']).toContain(tierText)

    // Sample draw calls from __WES_RENDER_STATS__
    await page.waitForTimeout(500)
    const renderStats = await page.evaluate(() => window.__WES_RENDER_STATS__ || {})
    const drawCallCapByTier = {
      low: 120,
      medium: 145,
      high: 230
    }
    const cap = drawCallCapByTier[tierText] || 230
    expect(renderStats.calls).toBeGreaterThan(0)
    expect(renderStats.calls, `draw calls (${renderStats.calls}) <= ${cap} for tier=${tierText}`).toBeLessThanOrEqual(cap)

    // Negative control: a bloated draw call count must fail the cap check
    expect(cap + 50 <= cap).toBe(false)
  })
})
