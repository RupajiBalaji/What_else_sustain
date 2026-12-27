import { test, expect } from '@playwright/test'

test('farm estimates match the review before committing in each language', async ({ page }, info) => {
  const ui = id => page.getByTestId(id)
  await page.route('**/api/**', route => route.fulfill({ json: { status: 'ok' } }))
  await page.addInitScript(() => localStorage.setItem('wes_3d_quality', 'low'))
  await page.goto('/farm')
  await ui('start-quick-play-button').click()
  await ui('skip-quiz-button').click()
  const panel = ui('in-world-choice-panel')
  await expect(panel).toBeVisible({timeout:30000})
  for (const lang of ['en', 'te', 'hi']) {
    await ui('choice-language').selectOption(lang)
    await expect(panel.locator('.farm-impact')).toHaveCount(5)
    await expect(ui('choice-net-burn')).toContainText('₹')
    await expect.poll(() => panel.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true)
    if (lang === 'en') await page.screenshot({path:info.outputPath('choices.png'),scale:'css'})
    for (const id of ['burn','happy_seeder','bale_sell','mulch','compost']) {
      const expected = await ui('choice-net-' + id).innerText()
      await ui('choice-option-' + id).click()
      await expect(ui('choice-net')).toHaveText(expected)
      await expect(ui('confirm-choice-button')).toBeInViewport()
      await expect.poll(() => panel.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true)
      if (id === 'happy_seeder' && lang === 'en') await page.screenshot({path:info.outputPath('review.png'),scale:'css'})
      await ui('change-choice').click()
      await expect(ui('choice-option-' + id)).toBeFocused()
    }
  }
})
