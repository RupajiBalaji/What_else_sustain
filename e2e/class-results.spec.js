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
})
