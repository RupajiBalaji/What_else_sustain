import { test, expect } from '@playwright/test'

test.beforeEach(async ({page}) => {
  await page.route('**/api/**', route => route.fulfill({json: { status: 'ok' }}))
})

test('Student entry protects younger players and teacher link loads', async ({page}) => {
  const ui = id => page.getByTestId(id)
  await page.goto('/')
  await ui('landing-classroom-button').click()
  await expect(page).toHaveURL(/\/profile\/student$/)
  await ui('profile-age-select').selectOption('under_13')
  await expect(ui('profile-under13-notice')).toBeVisible()
  await expect(ui('profile-nickname-input')).toHaveCount(0)
  await page.goBack()
  await expect(ui('intro-page')).toBeVisible()
  await page.goto('/teacher')
  await expect(ui('teacher-dashboard-page')).toBeVisible()
  await expect(ui('create-class-name-input')).toBeVisible()
})

test('Privacy distinguishes failure, retry and confirmed deletion', async ({page}) => {
  const ui = id => page.getByTestId(id)
  await page.goto('/')
  for (const [lang, title] of [['hi','गोपनीयता'],['te','గోప్యత'],['en','Privacy']]) {
    await ui('intro-lang-select').selectOption(lang)
    await ui('intro-privacy-button').click()
    await expect(page.getByRole('dialog')).toContainText(title)
    await page.keyboard.press('Escape')
    await expect(page.getByRole('dialog')).toHaveCount(0)
  }
  await page.evaluate(() => {
    localStorage.setItem('wes_session_id', 'test-only')
    localStorage.setItem('wes_user_profile', '{}')
  })
  let attempts = 0
  await page.route('**/api/sessions/test-only', route => {
    expect(route.request().method()).toBe('DELETE')
    attempts++
    return route.fulfill({status: attempts === 1 ? 503 : 200, json: {status: attempts === 2 ? 'pending' : 'deleted'}})
  })
  await ui('intro-privacy-button').click()
  const action = ui('privacy-delete-data-button')
  const status = page.getByRole('dialog').getByRole('status')
  await action.click()
  await expect(action).toContainText('Confirm')
  expect(attempts).toBe(0)
  for (let i = 1; i <= 2; i++) {
    await action.click()
    await expect(action).toHaveText('Retry server deletion')
    await expect(status).toContainText('Local profile reset. Server deletion unconfirmed')
    expect(await page.evaluate(() => localStorage.getItem('wes_session_id'))).toBe('test-only')
    expect(await page.evaluate(() => localStorage.getItem('wes_user_profile'))).toBeNull()
  }
  await action.click()
  await expect(status).toContainText('Server deletion confirmed')
  expect(await page.evaluate(() => localStorage.getItem('wes_session_id'))).toBeNull()
  expect(attempts).toBe(3)
})

test('Telugu full season from sowing through harvest to straw options', async ({page}, info) => {
  const ui = id => page.getByTestId(id)
  await page.addInitScript(() => sessionStorage.setItem('wes_no_fps_fallback','1'))
  await page.goto('/farm')
  await ui('mode-choice-lang-select').selectOption('te')
  await ui('start-full-season-button').click()
  await expect(page).toHaveURL(/\/farm\/season$/)
  const jump = ui('jump-to-decisions-sowing-btn')
  const quiz = ui('skip-quiz-button')
  await expect(quiz.or(jump).first()).toBeVisible()
  if (await quiz.isVisible()) await quiz.click()
  await expect(jump).toContainText('గడ్డి')
  await page.screenshot({path:info.outputPath('sow.png')})
  await page.locator('[data-sow]').press('Space')
  await expect(page.getByText(/వరుస 2/)).toBeVisible()
  await page.getByTitle('పంట పెరుగుదల చూడండి').click()
  await expect(ui('growing-timelapse-text')).toContainText('పంట పెరుగుదల')
  await ui('skip-growing-button').click()
  await expect(ui('skip-harvest-button')).toBeVisible()
  await ui('skip-harvest-button').click()
  const choice = ui('choice-option-happy_seeder')
  await expect(quiz.or(choice).first()).toBeVisible()
  if (await quiz.isVisible()) await quiz.click()
  await expect(choice).toBeVisible()
  await page.goBack()
  await expect(ui('mode-choice-page')).toBeVisible()
})
