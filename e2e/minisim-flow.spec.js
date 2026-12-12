import { test, expect } from '@playwright/test'
import fs from 'node:fs'
import path from 'node:path'

async function enterHubAsCitizen(page) {
  await page.route('**/api/**', async (route) => {
    await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ status: 'ok' }) })
  })
  await page.addInitScript(() => {
    try {
      localStorage.clear()
      sessionStorage.clear()
    } catch {}
  })
  await page.goto('/')
  await page.locator('[data-testid="intro-enter-button"]').click()
  await page.locator('[data-testid="role-card-citizen"]').click()
  await page.locator('[data-testid="profile-consent-checkbox"]').check()
  await page.locator('[data-testid="profile-submit-button"]').click()
  await page.locator('[data-testid="hub-page"]').waitFor({ state: 'visible', timeout: 15000 })
}

async function checkNoOverlapOrHorizontalScroll(page) {
  return page.evaluate(() => {
    const vw = window.innerWidth
    const els = Array.from(document.querySelectorAll('button, h1, h2, p, [data-testid="minisim-scene"]'))
      .filter((el) => {
        const s = getComputedStyle(el)
        if (s.display === 'none' || s.visibility === 'hidden') return false
        const r = el.getBoundingClientRect()
        return r.width > 0 && r.height > 0
      })
      .map((el) => {
        const r = el.getBoundingClientRect()
        return { tag: el.tagName, testid: el.getAttribute('data-testid') || '', left: r.left, right: r.right, top: r.top, bottom: r.bottom }
      })
    const clipped = els.filter((e) => e.right > vw + 2 || e.left < -2)
    return { vw, scrollWidth: document.documentElement.scrollWidth, clipped }
  })
}

const SIM_CASES = [
  'plastic_single_use_bottles',
  'kitchen_food_scraps_bin',
  'kitchen_overcooking',
  'plastic_bags_mixed',
  'water_running_taps',
  'power_standby',
  'waste_mixed_wet_dry',
  'waste_burning_leaves_garbage',
  'waste_ewaste_bin',
].map((id) => {
  const spec = JSON.parse(fs.readFileSync(path.resolve(`src/content/sims/${id}.json`), 'utf8'))
  const harmful = spec.choices.find((c) => c.kind === 'mistake')
  const alt = spec.choices.find((c) => c.kind === 'alternative')
  return {
    id,
    harmfulChoiceId: harmful.id,
    altChoiceId: alt.id,
  }
})

test.describe('Part B Mini-Simulation Flow', () => {
  for (const sim of SIM_CASES) {
    test(`${sim.id}: Hub -> See it happen -> harmful choice -> What else -> Compare -> Rewind -> Pledge`, async ({ page }) => {
      const pageErrors = []
      page.on('pageerror', (err) => pageErrors.push(err.message))

      await enterHubAsCitizen(page)
      const vp = page.viewportSize()
      const vpTag = `${vp.width}x${vp.height}`

      // Open mistake detail from Hub catalog
      const mistakeBtn = page.locator(`[data-testid="hub-mistake-${sim.id}"]`)
      await mistakeBtn.scrollIntoViewIfNeeded()
      await mistakeBtn.click()
      await page.locator('[data-testid="finder-mistake-detail"]').waitFor({ state: 'visible', timeout: 10000 })

      // Click See it happen -> lazy-loads MiniSimPlayer
      await page.locator(`[data-testid="finder-see-it-${sim.id}"]`).click()
      await page.locator('[data-testid="minisim-player"]').waitFor({ state: 'visible', timeout: 15000 })

      // Caption "Game model, not a measurement" visible & zero digits/% in scene text
      const modelCaption = page.locator('[data-testid="minisim-model-caption"]')
      await expect(modelCaption).toHaveText('Game model, not a measurement')
      const sceneText = await page.locator('[data-testid="minisim-scene"]').innerText()
      expect(/\d|%|\u20B9/.test(sceneText), `Scene text must have no digits/%: ${sceneText}`).toBe(false)

      // Layout check
      const layout = await checkNoOverlapOrHorizontalScroll(page)
      expect(layout.clipped).toEqual([])
      expect(layout.scrollWidth).toBeLessThanOrEqual(layout.vw + 1)

      // Make harmful choice -> skip animation -> outcome
      await page.locator(`[data-testid="minisim-choice-${sim.harmfulChoiceId}"]`).click()
      const skipBtn = page.locator('[data-testid="minisim-skip-btn"]')
      if (await skipBtn.isVisible().catch(() => false)) {
        await skipBtn.click()
      }
      await page.locator('[data-testid="minisim-outcome"]').waitFor({ state: 'visible', timeout: 10000 })
      await page.screenshot({ path: path.join('tests/screenshots', `b-minisim-${sim.id}-outcome-${vpTag}.png`) })

      // What else? -> choose alternative -> outcome -> Compare
      await page.locator('[data-testid="minisim-what-else-btn"]').click()
      await page.locator(`[data-testid="minisim-choice-${sim.altChoiceId}"]`).click()
      if (await skipBtn.isVisible().catch(() => false)) {
        await skipBtn.click()
      }
      await page.locator('[data-testid="minisim-outcome"]').waitFor({ state: 'visible', timeout: 10000 })

      await page.locator('[data-testid="minisim-compare-btn"]').click()
      await page.locator('[data-testid="minisim-compare"]').waitFor({ state: 'visible', timeout: 10000 })
      await page.screenshot({ path: path.join('tests/screenshots', `b-minisim-${sim.id}-compare-${vpTag}.png`) })

      // Pledge
      await page.locator('[data-testid="minisim-pledge-btn"]').click()
      await page.locator('[data-testid="minisim-pledge"]').waitFor({ state: 'visible', timeout: 10000 })

      // Rewind restores state back to situation
      await page.locator('[data-testid="minisim-rewind-btn"]').click()
      await expect(page.locator(`[data-testid="minisim-choice-${sim.harmfulChoiceId}"]`)).toBeVisible()
      expect(pageErrors, `Unexpected page errors: ${pageErrors.join('; ')}`).toEqual([])
    })
  }
})
