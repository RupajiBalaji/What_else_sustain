import { STRAW_PILES_DATA } from '../src/game3d/config/strawData.js'
import { test, expect } from '@playwright/test'

test('village wind matches smoke request, carries smoke to houses and clears on rewind', async ({ page, isMobile }) => {
  const errors = []
  page.on('pageerror', e => errors.push(e.message))
  page.on('console', m => {
    if (m.type() === 'error' && /shader|WebGLProgram/i.test(m.text())) errors.push(m.text())
  })
  let request
  await page.route('**/api/**', route => {
    if (route.request().url().includes('/simulate/smoke')) request = route.request().postDataJSON()
    return route.fulfill({json:{status:'ok'}})
  })
  await page.addInitScript(low => {
    sessionStorage.setItem('wes_no_fps_fallback', '1')
    localStorage.setItem('wes_3d_quality', low ? 'low' : 'medium')
    localStorage.setItem('wes_tier_locked', 'true')
  }, isMobile)
  await page.goto('/farm')
  await page.getByTestId('start-quick-play-button').click()
  await page.getByTestId('skip-quiz-button').click()
  await page.getByTestId('choice-option-burn').click({force:true})
  // Record the actual frame of each ignition, independent of screenshot latency.
  await page.evaluate(piles => {
    window.lightingDistances = {}
    function sample() {
      const d = window.__wes_debug
      const [x,z] = d.getPileTourState().farmerPos
      for (const id of d.getIgnitedPiles()) {
        const pile = piles.find(p => p.id === id)
        window.lightingDistances[id] ??= Math.hypot(x - pile.x, z - pile.z)
      }
      window.lightFrame = requestAnimationFrame(sample)
    }
    sample()
  }, STRAW_PILES_DATA)
  await page.getByTestId('confirm-choice-button').click({force:true})
  await expect.poll(() => request, {timeout:15000}).toMatchObject({wind_dir_deg:12, wind_speed_ms:3.8})
  const read = () => page.evaluate(() => {
    const scene = window.__wes_debug.scene
    const smoke = scene.getObjectByName('VillagePlume')
    const matrices = smoke.instanceMatrix.array
    let reached = false
    for (let i = 0; i < smoke.count; i++) {
      const x = matrices[i * 16 + 12]
      const z = matrices[i * 16 + 14]
      if (z >= 42 && z <= 48 && x >= -15 && x <= 24) reached = true
    }
    const flag = scene.getObjectByName('WindFlagPole').children[2]
    return {
      reached, smoke:smoke.count, fire:scene.getObjectByName('PileFire').count,
      sparks:scene.getObjectByName('WindEmbers').count,
      charred:!!scene.getObjectByName('ScorchedSoil'),
      flag:flag.rotation.y + Math.PI / 2
    }
  })
  await expect.poll(async () => (await read()).fire).toBeGreaterThan(0)
  const lit = await read()
  expect(lit.charred).toBe(true)
  expect(Math.abs(lit.flag - request.wind_dir_deg * Math.PI / 180)).toBeLessThanOrEqual(.251)
  await expect.poll(async () => (await read()).reached, {timeout:25000}).toBe(true)
  expect((await read()).smoke).toBeLessThanOrEqual(isMobile ? 64 : 110)
  await page.waitForFunction(() => Object.keys(window.lightingDistances).length === 8, null, {timeout:75000})
  const distances = await page.evaluate(() => {
    cancelAnimationFrame(window.lightFrame)
    return window.lightingDistances
  })
  for (const pile of STRAW_PILES_DATA) expect(distances[pile.id], pile.id).toBeLessThanOrEqual(2.5)
  await page.getByTestId('what-else-rewind-button').click({force:true})
  await expect(page.getByTestId('in-world-choice-panel')).toBeVisible()
  await expect.poll(read).toMatchObject({smoke:0, fire:0, sparks:0, charred:false})
  expect(errors).toEqual([])
})
