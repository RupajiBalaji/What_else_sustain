import { test, expect } from '@playwright/test'

for (const failure of ['WebGL 1 only', 'context loss']) {
  test('Lite mode remains playable after ' + failure, async ({ page }) => {
    const errors = []
    page.on('pageerror', error => errors.push(error.message))
    await page.route('**/api/**', route => route.fulfill({ json: { status: 'ok' } }))
    await page.addInitScript(block => {
      sessionStorage.setItem('wes_no_fps_fallback', '1')
      localStorage.setItem('wes_3d_quality', 'low')
      if (!block) return
      const original = HTMLCanvasElement.prototype.getContext
      HTMLCanvasElement.prototype.getContext = function (kind, ...args) {
        return kind === 'webgl2' ? null : original.call(this, kind, ...args)
      }
    }, failure === 'WebGL 1 only')
    await page.goto('/farm')
    await page.getByTestId('start-quick-play-button').click()
    if (failure === 'context loss') {
      await page.getByTestId('skip-quiz-button').click()
      await expect(page.getByTestId('in-world-choice-panel')).toBeVisible()
      await page.evaluate(() => {
        const canvas = window.__wes_debug.gl.domElement
        canvas.dispatchEvent(new Event('webglcontextlost', { cancelable: true }))
      })
    }
    const notice = page.getByTestId('graphics-fallback')
    await expect(notice).toContainText('Lite mode')
    await page.getByRole('button', { name: 'Dismiss', exact: true }).click()
    await expect(notice).toHaveCount(0)
    await page.getByLabel('Play Farm Field Challenge').first().click()
    await expect(page).toHaveURL(/\/lite\/game_farm$/)
    expect(errors).toEqual([])
  })
}
