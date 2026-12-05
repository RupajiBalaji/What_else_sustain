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

test.describe('Growing Time-Lapse Banner (Round 9 T2)', () => {
  test('progresses monotonically 0->100 with >= 3 distinct values and auto-completes within 12s without Skip', async ({ page }) => {
    await startToDecision(page)

    // Note on negative control: the old bug occurred when GrowingTimeLapse's effect depended on an
    // unstable inline onComplete prop and restarted on every HUD re-render. Keeping that old bug behind
    // a production toggle is avoided; instead we verify monotonic progress across >= 3 distinct values
    // and automatic completion within 12s without clicking Skip.
    await page.evaluate(() => window.__wes_debug?.setSeasonPhase?.('growing'))

    const banner = page.locator('[data-testid="growing-timelapse-banner"]')
    await banner.waitFor({ state: 'visible', timeout: 5000 })

    const percentages = []
    let completed = false

    for (let i = 0; i < 24; i++) {
      const isVisible = await banner.isVisible().catch(() => false)
      if (!isVisible) {
        completed = true
        break
      }
      const text = await page.locator('[data-testid="growing-timelapse-text"]').innerText({ timeout: 500 }).catch(() => '')
      const match = text.match(/\((\d+)%\)/)
      if (match) {
        const val = parseInt(match[1], 10)
        if (percentages.length > 0) {
          expect(val, `Growing percentage must never decrease (${percentages[percentages.length - 1]}% -> ${val}%)`).toBeGreaterThanOrEqual(percentages[percentages.length - 1])
        }
        percentages.push(val)
        if (val >= 100) {
          completed = true
          break
        }
      }
      await page.waitForTimeout(500)
    }

    if (!completed) {
      const stillVisible = await banner.isVisible().catch(() => false)
      completed = !stillVisible
    }

    const distinctCount = new Set(percentages).size
    expect(distinctCount, `Expected >= 3 distinct percentage readings, got ${JSON.stringify(percentages)}`).toBeGreaterThanOrEqual(3)
    expect(completed, `Growing banner must reach 100% or disappear within 12s (saw ${JSON.stringify(percentages)})`).toBe(true)
  })
})
