import { test, expect } from '@playwright/test'

function rectsIntersect(a, b) {
  return !(a.right <= b.left || a.left >= b.right || a.bottom <= b.top || a.top >= b.bottom)
}

test.describe('Burn Screen Phone Layout (R3-1)', () => {
  test('smoke panel title, toast banner, cost card, farmer, and action buttons never intersect on burn end screen', async ({ page }) => {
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

    await page.locator('[data-testid="choice-option-burn"]').click({ force: true })
    const confirmBtn = page.locator('[data-testid="confirm-choice-button"]')
    await confirmBtn.waitFor({ state: 'visible', timeout: 10000 })
    await confirmBtn.click({ force: true })

    // Wait for burn end screen (Continue + Watch the village + Burn complete toast)
    const continueBtn = page.locator('[data-testid="continue-to-report-button"]')
    await continueBtn.waitFor({ state: 'visible', timeout: 45000 })

    const rects = await page.evaluate(() => {
      const getRect = (sel) => {
        const el = document.querySelector(sel)
        if (!el) return null
        const st = window.getComputedStyle(el)
        if (st.display === 'none' || st.visibility === 'hidden' || Number(st.opacity) === 0) return null
        const r = el.getBoundingClientRect()
        return r.width > 2 && r.height > 2
          ? { left: r.left, top: r.top, right: r.right, bottom: r.bottom, width: r.width, height: r.height }
          : null
      }
      const farmer = window.__wes_debug?.getFarmerScreenPos?.()
      const farmerBox = farmer?.inFrustum
        ? { left: farmer.x - 24, top: farmer.y - 60, right: farmer.x + 24, bottom: farmer.y + 10 }
        : null
      return {
        smokeHud: getRect('[data-testid="smoke-meter-hud"]'),
        smokeTitle: getRect('[data-testid="smoke-meter-title"]'),
        toast: getRect('[data-testid="hud-toast-notice"]'),
        callout: getRect('[data-testid="consequence-callout-card"]'),
        watchBtn: getRect('[data-testid="watch-village-button"]'),
        continueBtn: getRect('[data-testid="continue-to-report-button"]'),
        whatElseControls: getRect('[data-testid="what-else-controls"]'),
        joystick: getRect('[data-testid="virtual-joystick"]'),
        zoomControls: getRect('[data-testid="camera-controls-cluster"]'),
        farmerBox
      }
    })

    expect(rects.smokeHud).toBeTruthy()
    expect(rects.smokeTitle).toBeTruthy()
    expect(rects.watchBtn).toBeTruthy()
    expect(rects.continueBtn).toBeTruthy()

    if (rects.toast) {
      expect(rectsIntersect(rects.toast, rects.smokeHud), 'toast vs smokeHud').toBe(false)
      expect(rectsIntersect(rects.toast, rects.smokeTitle), 'toast vs smokeTitle').toBe(false)
      expect(rectsIntersect(rects.toast, rects.watchBtn), 'toast vs watchBtn').toBe(false)
      expect(rectsIntersect(rects.toast, rects.continueBtn), 'toast vs continueBtn').toBe(false)
      if (rects.callout) {
        expect(rectsIntersect(rects.toast, rects.callout), 'toast vs callout').toBe(false)
      }
    }

    if (rects.callout) {
      expect(rectsIntersect(rects.callout, rects.smokeHud), 'callout vs smokeHud').toBe(false)
      expect(rectsIntersect(rects.callout, rects.watchBtn), 'callout vs watchBtn').toBe(false)
      expect(rectsIntersect(rects.callout, rects.continueBtn), 'callout vs continueBtn').toBe(false)
      if (rects.whatElseControls) {
        expect(rectsIntersect(rects.callout, rects.whatElseControls), 'callout vs whatElseControls').toBe(false)
      }
      if (rects.joystick) {
        expect(rectsIntersect(rects.callout, rects.joystick), 'callout vs joystick').toBe(false)
      }
      if (rects.zoomControls) {
        expect(rectsIntersect(rects.callout, rects.zoomControls), 'callout vs zoomControls').toBe(false)
      }
      if (rects.farmerBox) {
        expect(rectsIntersect(rects.callout, rects.farmerBox), 'callout vs farmer').toBe(false)
      }
    }

    // Negative control: overlapping boxes must trigger intersection failure
    expect(rectsIntersect({ left: 10, top: 50, right: 200, bottom: 100 }, { left: 20, top: 60, right: 150, bottom: 90 })).toBe(true)
  })
})
