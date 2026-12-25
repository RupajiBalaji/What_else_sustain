import { test, expect } from '@playwright/test'

test('rigged farmer walks, sprints only on hold, and villagers react independently', async ({ page, hasTouch }) => {
  const errors = []
  page.on('pageerror', e => errors.push(e.message))
  await page.route('**/api/**', route => route.fulfill({ json: { status: 'ok' } }))
  await page.addInitScript(() => {
    sessionStorage.setItem('wes_pending_3d_start', 'decision')
    localStorage.setItem('wes_3d_quality', 'medium')
  })
  await page.goto('/?noFpsFallback=1')
  await page.getByTestId('skip-quiz-button').click()
  const motion = () => page.evaluate(() => window.__wes_debug.scene.getObjectByName('farmer')?.parent.userData.motion)
  await expect.poll(motion).toBe('idle')
  await page.keyboard.down('s')
  await expect.poll(motion).toBe('walk')
  await page.keyboard.down('Shift')
  await expect.poll(motion).toBe('run')
  await page.keyboard.up('Shift')
  await expect.poll(motion).toBe('walk')
  await page.keyboard.up('s')
  await expect.poll(motion).toBe('idle')
  await page.getByTestId('choice-option-mulch').click()
  await page.getByTestId('confirm-choice-button').click()
  await expect.poll(motion).toBe('bend')
  await expect.poll(() => page.evaluate(() => {
    const rigs = new Set()
    window.__wes_debug.scene.getObjectByName('VillagersGroup').traverse(node => {
      if (node.isSkinnedMesh && node.parent.userData.motion === 'wave') rigs.add(node.skeleton.bones[0])
    })
    return rigs.size
  })).toBe(6)
  if (hasTouch) {
    const button = page.getByTestId('hold-sprint')
    await expect(button).toBeVisible()
    const rect = await button.boundingBox()
    const stick = await page.getByTestId('virtual-joystick').boundingBox()
    const client = await page.context().newCDPSession(page)
    const point = { x: stick.x + stick.width / 2, y: stick.y + stick.height / 2 + 44, id: 1 }
    const sprint = { x: rect.x + rect.width / 2, y: rect.y + rect.height / 2, id: 2 }
    const touch = (type, touchPoints) => client.send('Input.dispatchTouchEvent', { type, touchPoints })
    await touch('touchStart', [point])
    await expect.poll(motion).toBe('walk')
    await touch('touchStart', [point, sprint])
    await expect.poll(motion).toBe('run')
    await touch('touchEnd', [])
    await expect.poll(motion).toBe('bend')
    expect(await page.evaluate(() => window.__wes_debug.playerInput.touchSprint)).toBe(false)
  }
  expect(errors).toEqual([])
})
