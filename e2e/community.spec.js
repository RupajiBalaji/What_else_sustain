import {test, expect} from '@playwright/test'

test('community scores, offline mode, certificate and daily mission', async ({page}, info) => {
  const ui = id => page.getByTestId(id)
  let offline = false
  await page.route('**/api/community/week', route => offline ? route.abort() :
    route.fulfill({json:{pledges:12,participants:6,teams:[2,5],team:1}}))
  await page.route('**/api/sessions/**', route => route.fulfill({json:{status:'ok'}}))
  await page.goto('/')
  await page.evaluate(() => {
    localStorage.setItem('wes_user_profile',JSON.stringify({role:'student',ageBand:'13_17',classCode:'ABC123'}))
    localStorage.setItem('wes_app_rewards_v1', JSON.stringify({student:{
      pledgedIds:['water_running_taps','power_standby','kitchen_overcooking']
    }}))
  })
  await page.goto('/hub')
  await ui('open-community').click()
  await expect(ui('community-board')).toContainText('#1 Forests · Your team')
  await page.screenshot({path:info.outputPath('community.png'),scale:'css'})
  const download = page.waitForEvent('download')
  await ui('save-certificate').click()
  expect((await download).suggestedFilename()).toBe('What-Else-Sustain.png')
  const link = await page.getByRole('link',{name:/WhatsApp/}).getAttribute('href')
  expect(decodeURIComponent(link)).toContain('90 XP')
  expect(link).not.toContain('ABC123')
  offline = true
  await page.getByRole('button',{name:'Refresh scores'}).click()
  await expect(ui('community-board')).toContainText('Live scores unavailable')
  await ui('challenge-play').click()
  await ui('finder-see-it-kitchen_food_scraps_bin').click()
  await page.locator('.ms-choice-btn--alt').first().click()
  await ui('minisim-pledge-btn').click()
  await ui('minisim-done-btn').click()
  await page.reload()
  for (const lang of ['en','hi','te']) {
    await ui('hub-lang-select').selectOption(lang)
    await ui('open-community').click()
    await expect(ui('daily-mission')).toContainText('✓')
    expect(await page.locator('.wes-community').evaluate(d => d.scrollWidth <= d.clientWidth && d.offsetHeight <= innerHeight)).toBe(true)
    await page.keyboard.press('Escape')
  }
})
