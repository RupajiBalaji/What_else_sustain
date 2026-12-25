import { test, expect } from '@playwright/test'

test('Quick Play automatically reduces resolution under sustained slow frames', async ({ page }) => {
  const errors = []
  page.on('pageerror', error => errors.push(error.message))
  await page.route('**/api/**', route => route.fulfill({ json: { status: 'ok' } }))
  await page.addInitScript(() => {
    sessionStorage.setItem('wes_no_fps_fallback', '1')
    localStorage.setItem('wes_3d_quality', 'medium')
    localStorage.setItem('wes_tier_locked', 'false')
    // Limit frame delivery without changing the game's clock or its FPS calculation.
    const raf = window.requestAnimationFrame.bind(window)
    window.requestAnimationFrame = callback => raf(() => {
      setTimeout(() => callback(performance.now()), 65)
    })
  })
  await page.goto('/farm')
  await page.getByTestId('start-quick-play-button').click()
  await page.getByTestId('skip-quiz-button').click()
  await expect(page.getByTestId('in-world-choice-panel')).toBeVisible()
  expect(await page.evaluate(() => sessionStorage.getItem('wes_pending_3d_start'))).toBeNull()
  const resolution = () => page.evaluate(() => {
    const canvas = window.__wes_debug.gl.domElement
    return canvas.width / canvas.clientWidth
  })
  const initial = await resolution()
  expect(initial).toBeGreaterThan(0)
  await expect.poll(resolution, { timeout: 25000 }).toBeCloseTo(initial * 0.85, 2)
  expect(errors).toEqual([])
})
