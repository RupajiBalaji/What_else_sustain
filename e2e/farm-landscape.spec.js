import { test, expect } from '@playwright/test'

test('farm horizon, vegetation and village stay aligned across quality tiers', async ({ page, isMobile }) => {
  const errors = []
  page.on('pageerror', e => errors.push(e.message))
  page.on('console', m => {
    if (m.type() === 'error' && /shader|WebGLProgram/i.test(m.text())) errors.push(m.text())
  })
  await page.route('**/api/**', route => route.fulfill({ json: { status: 'ok' } }))
  await page.addInitScript(low => {
    sessionStorage.setItem('wes_pending_3d_start', 'decision')
    localStorage.setItem('wes_3d_quality', low ? 'low' : 'high')
    localStorage.setItem('wes_tier_locked', 'true')
  }, isMobile)
  await page.goto('/?noFpsFallback=1')
  await page.getByTestId('skip-quiz-button').click()
  await expect(page.getByTestId('in-world-choice-panel')).toBeVisible()
  await page.waitForFunction(() => window.__wes_debug?.scene?.getObjectByName('DistantHills'))
  const data = await page.evaluate(() => {
    const scene = window.__wes_debug.scene
    const pos = scene.getObjectByName('DistantHills').geometry.attributes.position
    let peak = 0
    let inside = 0
    for (let i = 0; i < pos.count; i++) {
      const height = pos.getZ(i)
      peak = Math.max(peak, height)
      if (Math.max(Math.abs(pos.getX(i)), Math.abs(pos.getY(i))) <= 70) inside = Math.max(inside, Math.abs(height))
    }
    const canopies = scene.getObjectsByProperty('name', 'LayeredCanopy')
    const homes = scene.getObjectsByProperty('name', 'VillageHomes')
    return {houses: homes.reduce((sum, h) => sum + h.count, 0), batches: homes.length, peak, inside, species:canopies.length, trees:canopies.reduce((sum, c) => sum + c.count, 0)}
  })
  expect(data.houses).toBe(10)
  expect(data.batches).toBe(3)
  expect(data.peak).toBeGreaterThan(10)
  expect(data.inside).toBe(0)
  expect(data.species).toBe(3)
  expect(data.trees).toBe(isMobile ? 15 : 22)
  await page.getByTestId('choice-option-burn').click({force:true})
  await page.getByTestId('confirm-choice-button').click({force:true})
  await page.getByTestId('skip-tour-button').click({force:true})
  await page.getByTestId('watch-village-button').click({force:true})
  await page.waitForFunction(() => Math.abs(window.__wes_debug.getCameraPose().target[2] - 44) < 1)
  const pose = await page.evaluate(() => window.__wes_debug.getCameraPose())
  const distance = Math.hypot(...pose.position.map((v, i) => v - pose.target[i]))
  expect(distance).toBeGreaterThan(12)
  expect(pose.position[2]).toBeLessThan(35)
  await expect(page.getByTestId('hud-toast-notice').filter({hasText: 'Watch the smoke plume'})).toHaveCount(0)
  await page.screenshot({path: 'tests/screenshots/village-' + page.viewportSize().width + '.png'})
  expect(errors).toEqual([])
})
