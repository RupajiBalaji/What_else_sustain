import { test, expect } from '@playwright/test'

test('one minute demo follows one clock without changing saved gameplay', async ({page}, info) => {
  test.setTimeout(120000)
  const errors = []
  const interactiveAssets = []
  page.on('request', req => {
    if (/\/(rapier\.es-|PlayFarm[-.])/.test(req.url())) interactiveAssets.push(req.url())
  })
  page.on('pageerror', error => errors.push(error.message))
  await page.route('**/api/**', route => route.fulfill({status:503,json:{}}))
  await page.goto('/')
  const saved = await page.evaluate(() => {
    const value = JSON.stringify({seasonIndex:4,money:4321,soilHealth:63,history:[]})
    localStorage.setItem('wes_season_save',value)
    localStorage.setItem('wes_3d_quality','low')
    return value
  })
  await page.getByTestId('intro-demo-button').click()
  const time = page.getByTestId('demo-time')
  const toggle = page.getByTestId('demo-pause')
  await expect(toggle).toBeEnabled({timeout:30000})
  await expect(time).toHaveText(/^[1-5]s /)
  await toggle.click()
  const paused = await time.innerText()
  await page.waitForTimeout(1200)
  expect(await time.innerText()).toBe(paused)
  await toggle.click()
  const start = Date.now() - parseInt(paused) * 1000
  let previous = 0
  const chapters = new Set()
  while (previous < 60 && Date.now()-start < 70000) {
    const [seconds,chapter,overflow] = await page.getByTestId('demo-mode-pill').evaluate(el =>
      [parseInt(el.querySelector('[data-testid=demo-time]').innerText), el.dataset.chapter, el.scrollWidth > el.clientWidth + 1])
    expect(seconds).toBeGreaterThanOrEqual(previous)
    expect(overflow).toBe(false)
    if (chapter === '2' && !chapters.has(chapter)) await page.screenshot({path:info.outputPath('demo.png'),scale:'css'})
    chapters.add(chapter)
    previous = seconds
    await page.waitForTimeout(500)
  }
  expect(Date.now()-start).toBeLessThan(65000)
  expect(Date.now()-start).toBeGreaterThan(58000)
  await expect(time).toHaveText('60s / 60s')
  expect([...chapters]).toEqual(['0','1','2','3','4','5','6'])
  expect(await page.evaluate(()=>localStorage.getItem('wes_season_save'))).toBe(saved)
  await toggle.click()
  await expect(time).toHaveText(/^[01]s /)
  expect(interactiveAssets).toEqual([])
  await page.getByTestId('demo-play').click()
  await expect(page).toHaveURL(/\/farm\/quick$/)
  await expect(time).toHaveCount(0)
  expect(errors).toEqual([])
})
