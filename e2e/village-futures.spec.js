import { test, expect } from '@playwright/test'

test.beforeEach(async ({page}) => {
  await page.route('**/api/**', route => route.fulfill({json:{status:'ok'}}))
  await page.addInitScript(() => {
    sessionStorage.setItem('wes_no_fps_fallback', '1')
    localStorage.setItem('wes_3d_quality', 'low')
  })
  await page.goto('/farm')
})

test('village preview works in three languages and compares all time horizons without starting 3D', async ({page}, info) => {
  const ui = id => page.getByTestId(id)
  const panel = ui('village-futures')
  for (const lang of ['en','te','hi']) {
    await ui('mode-choice-lang-select').selectOption(lang)
    await ui('preview-futures').click()
    await expect(panel).toBeVisible()
    await expect(panel.locator('figure')).toHaveCount(2)
    expect(await panel.evaluate(el => el.scrollWidth <= el.clientWidth + 1)).toBe(true)
    if (lang === 'en') await page.screenshot({path:info.outputPath('preview.png'),scale:'css'})
    await ui('future-year-0').click()
    await expect(ui('future-net').locator('td[data-value="0"]')).toHaveCount(2)
    for (const [i,method] of ['happy_seeder','mulch','bale_sell','compost'].entries()) {
      await ui('future-method').selectOption(method)
      const years = [1,5,10,20][i]
      await ui('future-year-' + years).click()
      await expect(ui('future-clear').locator('td').last()).toHaveAttribute('data-value',String(years*2))
    }
    await ui('future-scrubber').press('ArrowLeft')
    await expect(ui('future-scrubber')).toHaveValue('19')
    await expect(ui('future-clear').locator('td').last()).toHaveAttribute('data-value','38')
    await ui('future-focus-soil').click()
    await expect(ui('future-focus-soil')).toHaveAttribute('aria-pressed','true')
    await page.keyboard.press('Escape')
    await expect(ui('preview-futures')).toBeFocused()
  }
  await expect(page.locator('canvas')).toHaveCount(0)
})

test('future exploration preserves live farm, comparison and pledge', async ({page}) => {
  const ui = id => page.getByTestId(id)
  await ui('start-quick-play-button').click()
  await ui('skip-quiz-button').click()
  await ui('choice-option-mulch').click()
  await ui('confirm-choice-button').click()
  await ui('open-comparison-button').click()
  const snapshot = await page.evaluate(() => window.__wes_debug.getDecisionSnapshot())
  const state = () => page.evaluate(() => window.__wes_debug.getPersistentState())
  const before = await state()
  await ui('compare-futures').click()
  await expect(ui('future-method')).toHaveValue('mulch')
  await ui('future-year-0').click()
  await expect(ui('future-cash').locator('td').first()).toHaveAttribute('data-value',String(snapshot.money))
  await ui('future-method').selectOption('compost')
  await ui('future-year-20').click()
  await page.keyboard.press('Escape')
  await expect(ui('compare-futures')).toBeFocused()
  expect(await state()).toEqual(before)
  await ui('comparison-keep-choice-button').click()
  await expect(ui('pledge-card-modal')).toBeVisible()
})
