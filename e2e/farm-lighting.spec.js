import { test, expect } from '@playwright/test'

test('Farm lighting, ground and canal respect quality and motion preferences', async ({ page, isMobile }) => {
  const errors = []
  page.on('pageerror', e => errors.push(e.message))
  page.on('console', m => {
    if (m.type() === 'error' && /shader|WebGLProgram/i.test(m.text())) errors.push(m.text())
  })
  await page.route('**/api/**', route => route.fulfill({ json: { status: 'ok' } }))
  await page.emulateMedia({ reducedMotion: isMobile ? 'reduce' : 'no-preference' })
  await page.addInitScript(tier => {
    localStorage.setItem('wes_3d_quality', tier)
    localStorage.setItem('wes_tier_locked', 'true')
    sessionStorage.setItem('wes_pending_3d_start', 'decision')
  }, isMobile ? 'low' : 'high')
  await page.goto('/?noFpsFallback=1')
  await page.getByTestId('skip-quiz-button').click()
  await expect(page.getByTestId('in-world-choice-panel')).toBeVisible()
  await page.waitForFunction(() => window.__wes_debug?.scene?.getObjectByName('FarmSun'))
  const sample = () => page.evaluate(() => {
    const scene = window.__wes_debug.scene
    const sun = scene.getObjectByName('FarmSun')
    const ground = scene.getObjectByName('FarmGround')
    const canal = scene.getObjectByName('CanalWater')
    const bed = scene.getObjectByName("CanalBed")
    const bank = bed.position.y + bed.geometry.parameters.height / 2
    return {
      shadows: sun.shadow.map?.width ?? 0,
      bump: !!ground.material.bumpMap,
      texture: ground.material.map.image.width,
      waterAboveBank: canal.position.y - .08 * .32 > Math.max(bank, ground.position.y),
      ripples: canal.material.uniforms.uTime.value,
      sun: sun.position.x
    }
  })
  const first = await sample()
  expect(first).toMatchObject({ shadows: isMobile ? 0 : 1024, bump: !isMobile, texture: 256, waterAboveBank: true })
  await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))))
  const next = await sample()
  if (isMobile) expect(next).toEqual(first)
  else {
    expect(next.sun).not.toBe(first.sun)
    expect(next.ripples).toBeGreaterThan(first.ripples)
  }
  await page.locator('canvas').first().screenshot({ path: 'tests/screenshots/farm-light-' + page.viewportSize().width + '.png' })
  expect(errors).toEqual([])
})
