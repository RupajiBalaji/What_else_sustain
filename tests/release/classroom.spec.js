import { test, expect } from '@playwright/test'

test('production classroom counts two students, deduplicates and removes a deleted session', async ({browser, request, baseURL}, info) => {
  const school = await request.post('/api/classes', { data:{ name:'Release classroom' } })
  expect(school.status()).toBe(201)
  const {class_code} = await school.json()
  expect((await request.get('/openapi.json')).status()).toBe(404)
  expect((await request.get('/api/health')).headers()['cache-control']).toBe('no-store')
  const contexts = []
  async function enrol() {
    const context = await browser.newContext({baseURL, viewport:info.project.use.viewport})
    contexts.push(context)
    await context.route('**/*', route => new URL(route.request().url()).origin === baseURL ? route.continue() : route.abort())
    const page = await context.newPage()
    await page.goto('/profile/student')
    const ui = id => page.getByTestId(id)
    await ui('profile-class-code-input').fill(class_code)
    await ui('profile-consent-checkbox').check()
    await ui('profile-submit-button').click()
    await expect(ui('hub-page')).toBeVisible()
    return page
  }
  async function pledge(page) {
    const ui = id => page.getByTestId(id)
    await page.goto('/play/water_running_taps')
    await ui('minisim-choice-alt_turn_off_tap').click()
    const saved = page.waitForResponse(r => r.url().endsWith('/sessions/events') && r.request().postDataJSON().event_type === 'sim_pledge')
    await ui('minisim-pledge-btn').click()
    expect((await saved).status()).toBe(201)
    await ui('minisim-done-btn').click()
    await expect(ui('hub-page')).toBeVisible()
  }
  try {
    const a = await enrol()
    const b = await enrol()
    await pledge(a)
    await pledge(a)
    await pledge(b)
    await a.getByTestId('open-community').click()
    await expect(a.locator('.team-score b')).toHaveText(['1','1'])
    const session = await b.evaluate(() => localStorage.getItem('wes_session_id'))
    expect((await request.delete('/api/sessions/' + session)).status()).toBe(200)
    await a.getByRole('button',{name:'Refresh scores'}).click()
    await expect(a.locator('.team-score b')).toHaveText(['1','0'])
  } finally {
    for (const context of contexts) await context.close()
  }
})
