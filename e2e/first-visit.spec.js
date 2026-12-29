import { test, expect } from '@playwright/test'

test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', route => route.fulfill({json:{status:'ok'}}))
  await page.addInitScript(() => {
    localStorage.setItem('wes_3d_quality','low')
    sessionStorage.setItem('wes_no_fps_fallback','1')
  })
})

async function fits(page) {
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(1)
}

for (const lang of ['en','te','hi']) {
  for (const role of ['farmer','student','homemaker','citizen']) {
    test(role + ' ' + lang + ' profile, hub and navigation', async ({page}) => {
      const ui = id => page.getByTestId(id)
      await page.goto('/')
      await ui('intro-lang-select').selectOption(lang)
      await expect(page.locator('html')).toHaveAttribute('lang',lang)
      await expect(ui('intro-quick-farm')).toBeVisible()
      await fits(page)
      await ui('intro-enter-button').click()
      await ui('role-card-' + role).click()
      await expect(ui('profile-language-select')).toHaveValue(lang)
      await fits(page)
      await ui('profile-back-button').click()
      await ui('role-card-' + role).click()
      await ui('profile-consent-checkbox').check()
      await ui('profile-submit-button').click()
      await expect(ui('hub-page')).toBeVisible()
      await expect(ui('hub-mistake-farm_burning_crop_residue')).toBeVisible()
      await fits(page)
      await ui('hub-mistake-kitchen_food_scraps_bin').click()
      await ui('finder-see-it-kitchen_food_scraps_bin').click()
      await expect(ui('minisim-player')).toBeVisible()
      await fits(page)
      await page.goBack()
      await expect(ui('finder-mistake-detail')).toBeVisible()
      await page.goBack()
      await ui('hub-open-finder-button').click()
      await expect(ui('finder-question-page')).toBeVisible()
      await page.goBack()
      await ui('hub-open-farm-button').click()
      await expect(ui('mode-choice-lang-select')).toHaveValue(lang)
      await page.goBack()
      await ui('hub-change-role').click()
      await expect(ui('role-card-' + role)).toBeVisible()
    })
  }
}

test('direct farm, comparison and season report', async ({page}, info) => {
  const ui = id => page.getByTestId(id)
  const errors = []
  page.on('pageerror',error => errors.push(error.message))
  const requested = []
  page.on('request', request => {
    if (/vendor-three|vendor-r3f|FarmScene|PlayFarm/.test(request.url())) requested.push(request.url())
  })
  await page.goto('/')
  await expect(ui('intro-quick-farm')).toBeVisible()
  expect(requested).toEqual([])
  await expect(ui('intro-quick-farm')).toBeInViewport()
  await page.screenshot({path:info.outputPath('home.png'),animations:'disabled'})
  await ui('intro-quick-farm').click()
  await expect(ui('choice-option-happy_seeder')).toBeVisible({timeout:45000})
  expect(requested.length).toBeGreaterThan(0)
  await expect(ui('quiz-modal')).toHaveCount(0)
  await expect(ui('hud-reputation-chip')).toHaveCount(0)
  await expect(ui('in-world-choice-panel')).toBeInViewport()
  await page.screenshot({path:info.outputPath('pick.png')})
  for (const lang of ['te','hi','en']) {
    await ui('choice-language').selectOption(lang)
    await ui('choice-option-happy_seeder').click()
    await expect(ui('choice-net')).toContainText('7,000')
    await expect(ui('confirm-choice-button')).toBeInViewport()
    if (lang !== 'en') await ui('change-choice').click()
  }
  await ui('confirm-choice-button').click()
  await ui('continue-to-report-button').waitFor({timeout:45000})
  await ui('open-comparison-button').click()
  await expect(ui('comparison-difference')).toHaveText('−₹3,500')
  await expect.poll(() => ui('comparison-slider-modal').evaluate(el=>el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1)
  await page.keyboard.press('Escape')
  await ui('continue-to-report-button').click()
  await expect(ui('season-balance')).toContainText('₹')
  await expect(ui('season-costs')).toHaveJSProperty('open',false)
  await page.screenshot({path:info.outputPath('summary.png')})
  await expect(ui('next-season-button')).toBeInViewport()
  await ui('season-costs').locator('summary').click()
  await expect(ui('season-costs')).toContainText('−₹7,000')
  await ui('season-costs').locator('summary').click()
  await ui('next-season-button').click()
  await expect(ui('season-balance')).toBeHidden()
  await expect(ui('quiz-modal')).toHaveCount(0)
  expect(errors).toEqual([])
})
