import { test, expect } from '@playwright/test'

test('teacher sees service outages and paired quiz scores after retry', async ({ page }) => {
  let offline = true
  await page.route('**/api/classes', route => offline
    ? route.fulfill({ status: 503 })
    : route.fulfill({ json: { class_code: 'WES482', name: 'Field club', teacher_token: 'fixture' } }))
  await page.route('**/api/classes/WES482/dashboard*', route => route.fulfill({ json: {
    class_code: 'WES482', total_players: 3, first_choice_burn_percentage: 0, first_choice_burn_count: 0,
    quiz_pairs: 1, quiz_pre_count: 2, quiz_post_count: 2, avg_quiz_delta: -1, avg_quiz_pre: 4,
    avg_quiz_post: 3, avg_session_time_sec: 0, alternatives_tried_counts: {}, rank_distribution: {}
  } }))
  await page.goto('/teacher')
  await page.getByTestId('create-class-name-input').fill('Field club')
  const create = page.getByTestId('create-class-submit-btn')
  await create.click()
  await expect(page.getByRole('alert')).toContainText('temporarily unavailable')
  offline = false
  await create.click()
  await expect(page.getByTestId('metric-quiz-delta')).toHaveText('-1')
  await expect(page.getByText('1 completed both checks')).toBeVisible()
  await expect(page.getByTestId('student-invite-link')).toHaveValue(/\/profile\/student\?class=WES482$/)
  await expect(page.getByTestId('class-participation')).toContainText('3 joined')
})

test('a failed profile save can be retried without duplicating enrollment', async ({page}) => {
  const attempts = []
  await page.route('**/api/classes/WES482', route => route.fulfill({json:{valid:true, class_code:'WES482'}}))
  await page.route('**/api/sessions/profile', route => {
    const {session_id} = route.request().postDataJSON()
    attempts.push(session_id)
    return attempts.length === 1 ? route.fulfill({status:503}) : route.fulfill({json:{session_id,status:'saved'}})
  })
  await page.goto('/profile/student?class=WES482')
  await page.getByTestId('profile-consent-checkbox').check()
  const submit = page.getByTestId('profile-submit-button')
  await submit.click()
  await expect(page.getByRole('alert')).toContainText('Retry')
  expect(await page.evaluate(() => localStorage.getItem('wes_student_class_code'))).toBeNull()
  await submit.click()
  await expect(page.getByTestId('hub-page')).toBeVisible()
  expect(attempts).toEqual([attempts[0], attempts[0]])
})

test('under-13 profile ignores an invite and sends no class code', async ({page}) => {
  let checked = false
  await page.route('**/api/classes/**', route => { checked = true; return route.abort() })
  await page.goto('/profile/student?class=WES482')
  await page.getByTestId('profile-age-select').selectOption('under_13')
  await expect(page.getByTestId('profile-class-code-input')).toHaveCount(0)
  await page.getByTestId('profile-consent-checkbox').check()
  const profile = page.waitForRequest('**/api/sessions/profile')
  await page.getByTestId('profile-submit-button').click()
  expect((await profile).postDataJSON().class_code).toBeNull()
  await expect(page.getByTestId('hub-page')).toBeVisible()
  expect(checked).toBe(false)
})
