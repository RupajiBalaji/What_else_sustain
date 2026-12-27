import { test, expect } from '@playwright/test'

test('Rapier loads with the farm, a loose bale rolls, loads and clears on rewind', async ({ page }) => {
  const errors = []
  const requests = []
  page.on('request', r => { if (r.url().includes('rapier.es-')) requests.push(r.url()) })
  page.on('pageerror', error => errors.push(error.message))
  page.on('console', msg => {
    if (msg.type() === 'error' && /shader|WebGLProgram/i.test(msg.text())) errors.push(msg.text())
  })
  await page.route('**/api/**', route => route.fulfill({json: {status:'ok'}}))
  await page.goto('/')
  expect(requests).toHaveLength(0)
  await page.evaluate(() => {
    sessionStorage.setItem('wes_pending_3d_start', 'decision')
    localStorage.setItem('wes_3d_quality', 'medium')
  })
  await page.goto('/?noFpsFallback=1')
  await expect(page.getByTestId('skip-quiz-button')).toBeVisible()
  expect(requests).toHaveLength(0)
  await page.getByTestId('skip-quiz-button').click()
  await page.waitForFunction(() => window.__wes_debug?.physicsReady?.(), null, { timeout: 15000 })
  expect(requests.length).toBeGreaterThan(0)
  // Verify the WebGL program actually received the player's ground position.
  const grassCenter = () => page.evaluate(() => {
    const d = window.__wes_debug
    const material = d.scene.getObjectByName('GrassTuftsInstanced')?.material
    if (!material) return null
    const gl = d.gl.getContext()
    const program = d.gl.properties.get(material).currentProgram?.program
    const location = program && gl.getUniformLocation(program, 'uFarmer')
    return location ? Array.from(gl.getUniform(program, location), v => Math.round(v * 10) / 10) : null
  })
  await expect.poll(grassCenter).toEqual([-1.2, 10])
  await page.evaluate(() => window.__wes_debug.setPlayerPos([2, 0, 8]))
  await expect.poll(grassCenter).toEqual([2, 8])
  await page.getByTestId('choice-option-bale_sell').click({force:true})
  await page.getByTestId('confirm-choice-button').click({force:true})
  await page.waitForFunction(() => window.__wes_debug.getBaleSellState().progress >= .07)
  const result = await page.evaluate(async () => {
    const d = window.__wes_debug
    const bale = () => d.getBaleSellState().balePositions[0]
    const start = bale()
    d.setPlayerPos([start.x, 0, start.z - 1.15])
    try {
      while (d.getBaleSellState().progress < .32 && bale().z < start.z + .25) {
        // Hold the joystick toward world +Z even during the tracking camera move.
        const yaw = d.getCameraHeading()
        d.driveJoystick(Math.sin(yaw), -Math.cos(yaw))
        await new Promise(requestAnimationFrame)
      }
      await new Promise(requestAnimationFrame)
      const group = d.scene.getObjectByName('BalerAndBiomassTruckGroup')
      const mesh = group.getObjectByName('FieldBale-0')
      return { start, end:bale(), visible:mesh.visible, meshZ:mesh.position.z, rotation:mesh.children[0].rotation.x }
    } finally {
      d.resetPlayerInput()
    }
  })
  expect(result.visible).toBe(true)
  expect(result.end.z - result.start.z).toBeGreaterThan(.2)
  expect(result.meshZ - result.start.z).toBeGreaterThan(.1)
  expect(result.rotation).toBeGreaterThan(.1)
  await page.waitForFunction(() => window.__wes_debug.getBaleSellState().loadedOnTruck === 6)
  await page.getByTestId('what-else-rewind-button').click({force:true})
  await expect(page.getByTestId('in-world-choice-panel')).toBeVisible()
  await expect.poll(() => page.evaluate(() => window.__wes_debug.getBaleSellState()?.balePositions)).toEqual([])
  expect(errors).toEqual([])
})
