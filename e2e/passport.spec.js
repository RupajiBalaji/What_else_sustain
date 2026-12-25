import { test, expect } from '@playwright/test'

test('pledge replay, saved passport, language and next activity', async ({page}, info) => {
  const ui = id => page.getByTestId(id)
  const dialog = page.getByRole('dialog', {name:/Passport|पासपोर्ट|పాస్‌పోర్ట్/})
  await page.route('**/api/**', route => route.fulfill({json:{status:'ok'}}))
  await page.goto('/')
  await page.evaluate(() => {
    localStorage.setItem('wes_user_profile', JSON.stringify({role:'student'}))
    localStorage.setItem('wes_season_save', JSON.stringify({
      farmerXP:120, history:[{seasonIndex:1,choiceKey:'mulch'}],
    }))
  })
  for (let i = 0; i < 2; i++) {
    await page.goto('/play/water_running_taps')
    await ui('minisim-choice-alt_turn_off_tap').click()
    await ui('minisim-pledge-btn').click()
    await ui('open-passport').click()
    await expect(dialog).toContainText('Explorer · 30 XP')
    await expect(dialog).toContainText('Level 2 · 120 XP')
    await expect(ui('passport-total')).toContainText('2/6')
    await page.keyboard.press('Escape')
    await expect(ui('open-passport')).toBeFocused()
  }
  await ui('minisim-done-btn').click()
  await expect(ui('hub-page')).toBeVisible()
  await page.reload()
  for (const lang of ['en','hi','te']) {
    await ui('hub-lang-select').selectOption(lang)
    await ui('open-passport').click()
    await expect(dialog).toBeVisible()
    await expect(ui('passport-total')).toContainText('2/6')
    expect(await dialog.evaluate(d => d.scrollWidth <= d.clientWidth && d.offsetHeight <= innerHeight)).toBe(true)
    if (lang === 'en') await page.screenshot({path:info.outputPath('passport.png'),scale:'css'})
    if (lang !== 'te') await dialog.locator('header button').click()
  }
  await ui('passport-next').click()
  await expect(page).toHaveURL(/activities\/kitchen_food_scraps_bin/)
  await page.goto('/farm')
  await ui('open-passport').click()
  await expect(ui('passport-total')).toContainText('2/6')
})
