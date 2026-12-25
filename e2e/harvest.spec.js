import { test, expect } from '@playwright/test'

test('Landing artwork, reduced motion and the field shortcut', async ({ page }, info) => {
  await page.route('**/api/**', route => route.fulfill({ json: { status: 'ok' } }))
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/')
  const hero = page.locator('.l1-hero-bg')
  await expect(hero).toBeVisible()
  await expect.poll(() => hero.evaluate(img => img.naturalWidth)).toBeGreaterThan(0)
  await expect(page.locator('.harvest-sky svg')).toHaveCSS('animation-name', 'none')
  await page.locator('.harvest-down').click()
  await expect(page.getByTestId('preview-burn')).toBeInViewport()
  await page.getByTestId('preview-seed').click()
  await expect(page.getByTestId('preview-result')).toContainText('Happy Seeder')
  await page.getByTestId('preview-reset').click()
  const tiles = page.locator('.activity-art img')
  await expect(tiles).toHaveCount(10)
  const offsets = new Set()
  for (const img of await tiles.all()) {
    await img.locator('..').scrollIntoViewIfNeeded()
    await expect.poll(() => img.evaluate(el => el.naturalWidth)).toBeGreaterThan(0)
    offsets.add(await img.evaluate(el => el.style.left + '/' + el.style.top))
  }
  expect(offsets.size).toBe(10)
  await page.locator('#what-you-will-learn').evaluate(el => el.scrollIntoView())
  await expect(page.getByTestId('intro-lang-select')).toBeInViewport({ ratio: 1 })
  await page.screenshot({ path: info.outputPath('activities.png') })
})
