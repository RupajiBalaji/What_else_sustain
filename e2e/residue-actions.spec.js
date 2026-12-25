import { test, expect } from '@playwright/test'

for (const method of ['happy_seeder', 'mulch', 'bale_sell', 'compost']) {
  test(method + ' shows its own residue treatment', async ({ page }, info) => {
    const errors = []
    page.on('pageerror', error => errors.push(error.message))
    page.on('console', msg => {
      if (msg.type() === 'error' && /shader|WebGLProgram/i.test(msg.text())) errors.push(msg.text())
    })
    await page.route('**/api/**', route => route.fulfill({ json: { status: 'ok' } }))
    await page.addInitScript(() => {
      sessionStorage.setItem('wes_no_fps_fallback', '1')
      localStorage.setItem('wes_3d_quality', 'low')
    })
    const ui = id => page.getByTestId(id)
    await page.goto('/farm')
    await ui('start-quick-play-button').click()
    await ui('skip-quiz-button').click()
    await ui('choice-option-' + method).click()
    await ui('confirm-choice-button').click()
    await page.waitForFunction(key => {
      const debug = window.__wes_debug
      const get = name => debug.scene.getObjectByName(name)
      if (key === 'happy_seeder') return get('SeedDrillTrail') && get('SeedlingsInstanced')?.count > 20
      if (key === 'mulch') return get('ShreddedStraw')?.count > 260
      if (key === 'bale_sell') return get('LoadingBoom')?.visible && get('BaleCable')?.visible && debug.getBaleSellState().loadedOnTruck >= 2
      return get('CompostSpraySystem')?.children[0].instanceMatrix.array[13] > 0
    }, method, { timeout: 25000 })
    await expect(ui('active-alt-status-banner')).toBeVisible()
    await expect(ui('consequence-callout-card')).toHaveCount(0)
    await page.screenshot({ path: info.outputPath(method + '.png') })
    if (method === 'bale_sell') {
      await page.waitForFunction(() => window.__wes_debug.getBaleSellState().loadedOnTruck === 6)
    }
    if (method !== 'happy_seeder') {
      expect(await page.evaluate(() => !!window.__wes_debug.scene.getObjectByName('SeedlingsInstanced'))).toBe(false)
    }
    expect(errors).toEqual([])
  })
}
