import { test, expect } from '@playwright/test'

test.use({ viewport: { width: 360, height: 640 }, hasTouch: true, deviceScaleFactor: 3 })
test('mobile farm render budget at the first decision', async ({ page }, info) => {
  const errors = []
  page.on('pageerror', err => errors.push(err.message))
  await page.route('**/api/**', route => route.fulfill({ json: { status: 'ok' } }))
  await page.addInitScript(() => {
    sessionStorage.setItem('wes_no_fps_fallback', '1')
    localStorage.setItem('wes_3d_quality', 'low')
    localStorage.setItem('wes_tier_locked', 'true')
  })
  await page.goto('/farm')
  await page.getByTestId('start-quick-play-button').click()
  await page.getByTestId('skip-quiz-button').click()
  await expect(page.getByTestId('in-world-choice-panel')).toBeVisible()
  await page.waitForTimeout(3000)
  const metrics = await page.evaluate(async () => {
    const { gl } = window.__wes_debug
    const frames = []
    for (let i = 0; i < 20; i++) {
      await new Promise(requestAnimationFrame)
      frames.push({ calls: gl.info.render.calls, triangles: gl.info.render.triangles, time: performance.now() })
    }
    const median = key => frames.map(frame => frame[key]).sort((a,b) => a-b)[10]
    return { calls: median('calls'), triangles: median('triangles'), width: gl.domElement.width,
      frameMs: Math.round((frames.at(-1).time - frames[0].time) / 19) }
  })
  console.log(JSON.stringify(metrics))
  await page.screenshot({ scale: 'css', path: info.outputPath('farm.png') })
  expect(metrics.triangles).toBeGreaterThan(0)
  expect(metrics.triangles).toBeLessThan(53000)
  expect(metrics.width).toBe(360)
  for (const [width, height] of [[640, 360], [1024, 768], [360, 640]]) {
    await page.setViewportSize({ width, height })
    await expect.poll(() => page.evaluate(() => {
      const canvas = window.__wes_debug.gl.domElement
      return canvas.clientWidth === innerWidth && canvas.clientHeight === innerHeight &&
        canvas.width * canvas.height <= 640000 && canvas.width > 0
    })).toBe(true)
    await expect(page.getByTestId('choice-option-mulch')).toBeVisible()
  }
  expect(errors).toEqual([])
})
