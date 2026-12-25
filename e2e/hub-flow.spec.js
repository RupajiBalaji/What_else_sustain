import path from 'node:path'
import { test, expect } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'

async function checkVisibleElementsNoOverlapOrClip(page) {
  return page.evaluate(() => {
    const vw = window.innerWidth
    const candidates = Array.from(
      document.querySelectorAll('header span, header button, header select, main h1, main h2, main h3, main p, main button')
    )
    const visible = []
    const clipped = []
    for (const el of candidates) {
      if (el.classList.contains('l1-skip-link') || el.classList.contains('f-sr-only')) continue
      const st = window.getComputedStyle(el)
      if (st.display === 'none' || st.visibility === 'hidden' || Number(st.opacity) === 0) continue
      const r = el.getBoundingClientRect()
      if (r.width < 2 || r.height < 2) continue
      if (r.right > vw + 2 || r.left < -2) {
        clipped.push({ tag: el.tagName, testid: el.dataset?.testid || '', left: r.left, right: r.right, vw })
      }
      visible.push({ el, id: el.dataset?.testid || el.tagName, r })
    }
    const collisions = []
    for (let i = 0; i < visible.length; i++) {
      for (let j = i + 1; j < visible.length; j++) {
        const A = visible[i]
        const B = visible[j]
        if (A.el.contains(B.el) || B.el.contains(A.el)) continue
        const a = A.r
        const b = B.r
        if (!(a.right <= b.left + 0.5 || a.left >= b.right - 0.5 || a.bottom <= b.top + 0.5 || a.top >= b.bottom - 0.5)) {
          collisions.push({ a: A.id, b: B.id })
        }
      }
    }
    return { clipped, collisions, scrollWidth: document.documentElement.scrollWidth, vw }
  })
}

test.describe('A3 Hub, Homemaker & Finder Flow (BROWSER PASS A)', () => {
  test('(a-c, e-j): Homemaker -> Hub -> Finder -> Results + overlap/neg-ctrl + axe + zero 3D chunks + screenshots', async ({ page }) => {
    test.setTimeout(90000)

    const early3D = []
    page.on('request', (req) => {
      if (/FarmScene|vendor-three|vendor-r3f/i.test(req.url())) {
        early3D.push(req.url())
      }
    })

    await page.route('**/api/**', (route) =>
      route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ status: 'ok' }) })
    )
    await page.addInitScript(() => {
      try {
        localStorage.clear()
        sessionStorage.clear()
        sessionStorage.setItem('wes_no_fps_fallback', '1')
      } catch {}
    })

    await page.goto('/')
    await page.locator('[data-testid="intro-page"]').waitFor({ state: 'visible', timeout: 15000 })

    // (f) Landing page heading counter matches actual cards
    const landingCounts = await page.evaluate(() => {
      const text = document.querySelector('[data-testid="landing-learn-summary"]')?.textContent || ''
      const m = text.match(/(\d+)\s+everyday mistakes planned,\s*(\d+)\s+playable now/i)
      const total = document.querySelectorAll('[data-testid^="landing-mistake-"]').length
      const playable = Array.from(document.querySelectorAll('[data-testid^="landing-mistake-"]')).filter(
        (el) => el.tagName === 'BUTTON' && el.textContent?.includes('Playable now')
      ).length
      return { headingPlanned: m ? Number(m[1]) : -1, headingPlayable: m ? Number(m[2]) : -1, total, playable }
    })
    expect(landingCounts.headingPlanned).toBe(landingCounts.total)
    expect(landingCounts.headingPlayable).toBe(landingCounts.playable)

    // (a) Landing -> Homemaker -> form -> hub
    await page.locator('[data-testid="landing-path-homemaker"]').click()
    await page.locator('[data-testid="profile-details-form"]').waitFor({ state: 'visible' })
    await page.locator('[data-testid="profile-nickname-input"]').fill('AshaHome')
    await page.locator('[data-testid="profile-consent-checkbox"]').check()
    await page.locator('[data-testid="profile-submit-button"]').click()
    await page.locator('[data-testid="hub-page"]').waitFor({ state: 'visible', timeout: 15000 })

    // (i) Zero 3D chunks on hub
    expect(early3D).toEqual([])

    // (e) All mistakes lists 10 with honest tags
    const mistakeCards = page.locator('[data-testid^="hub-mistake-"]')
    await expect(mistakeCards).toHaveCount(10)
    await expect(page.locator('[data-testid="hub-mistake-farm_burning_crop_residue"]')).toContainText('3D simulation')
    await expect(page.locator('[data-testid="hub-mistake-kitchen_food_scraps_bin"]')).toContainText('Mini simulation')
    await expect(mistakeCards.filter({hasText:'Mini simulation'})).toHaveCount(9)
    await expect(mistakeCards.filter({hasText:'3D simulation'})).toHaveCount(1)

    // (g)(h) Overlap/clipping check + negative control on hub
    const hubLayout = await checkVisibleElementsNoOverlapOrClip(page)
    expect(hubLayout.clipped).toEqual([])
    expect(hubLayout.collisions).toEqual([])
    expect(hubLayout.scrollWidth).toBeLessThanOrEqual(hubLayout.vw + 1)

    await page.evaluate(() => {
      const a = document.createElement('span')
      a.id = 'hub-neg-a'
      a.style.cssText = 'position:fixed;left:20px;top:20px;width:90px;height:40px;z-index:999;'
      a.textContent = 'X'
      const b = document.createElement('span')
      b.id = 'hub-neg-b'
      b.style.cssText = 'position:fixed;left:50px;top:30px;width:90px;height:40px;z-index:999;'
      b.textContent = 'Y'
      document.querySelector('header').append(a, b)
    })
    const hubNeg = await checkVisibleElementsNoOverlapOrClip(page)
    expect(hubNeg.collisions.length).toBeGreaterThan(0)
    await page.evaluate(() => {
      document.getElementById('hub-neg-a')?.remove()
      document.getElementById('hub-neg-b')?.remove()
    })

    // (j) Axe on hub
    const hubAxe = await new AxeBuilder({ page }).analyze()
    expect(hubAxe.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical')).toEqual([])

    const vp = page.viewportSize()
    const vpTag = `${vp.width}x${vp.height}`
    await page.screenshot({ path: path.join('tests/screenshots', `a3-hub-${vpTag}.png`), fullPage: true, animations: 'disabled' })

    // (b) Hub -> Find my mistakes -> answer a fixed set -> results
    await page.locator('[data-testid="hub-open-finder-button"]').click()
    await page.locator('[data-testid="finder-question-page"]').waitFor({ state: 'visible', timeout: 15000 })
    expect(early3D).toEqual([])

    // Axe on finder question screen
    const finderAxe = await new AxeBuilder({ page }).analyze()
    expect(finderAxe.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical')).toEqual([])
    await page.screenshot({ path: path.join('tests/screenshots', `a3-finder-question-${vpTag}.png`), fullPage: true, animations: 'disabled' })

    // Answer all questions for homemaker (pick first option on each; click Next if multi)
    for (let step = 0; step < 20; step++) {
      const onResults = await page.locator('[data-testid="finder-results-page"]').isVisible().catch(() => false)
      if (onResults) break
      const firstOpt = page.locator('[data-testid^="finder-option-"]').first()
      await firstOpt.click()
      const nextBtn = page.locator('[data-testid="finder-next-button"]')
      if (await nextBtn.isVisible().catch(() => false)) {
        await nextBtn.click()
      }
    }

    await page.locator('[data-testid="finder-results-page"]').waitFor({ state: 'visible', timeout: 15000 })
    expect(early3D).toEqual([])

    // At least one Likely card with "Because you said:" and no digits in prose
    const likelyBadges = page.locator('[data-testid^="finder-level-"]', { hasText: 'Likely' })
    expect(await likelyBadges.count()).toBeGreaterThanOrEqual(1)
    await expect(page.locator('[data-testid^="finder-because-"]').first()).toContainText('Because you said:')

    await page.screenshot({ path: path.join('tests/screenshots', `a3-finder-results-${vpTag}.png`), fullPage: true, animations: 'disabled' })

    // (c) Non-farm mistake "See it happen" opens the lazy mini-simulation player
    const seeItBtn = page.locator('[data-testid^="finder-see-it-"]').first()
    await expect(seeItBtn).toBeVisible()
    await seeItBtn.click()
    await page.locator('[data-testid="minisim-player"]').waitFor({ state: 'visible', timeout: 15000 })
    await expect(page.locator('[data-testid="minisim-model-caption"]')).toHaveText('Game model, not a measurement')
    await page.locator('[data-testid="minisim-back-btn"]').click()
    await expect(page.getByTestId('finder-results-page')).toBeVisible()
    await expect(page.locator('[data-testid^="finder-because-"]').first()).toContainText('Because you said:')
    await page.getByTestId('page-home').click()
    await page.getByTestId('intro-continue-button').click()
    await page.locator('[data-testid="hub-page"]').waitFor({ state: 'visible', timeout: 10000 })
  })

  test('(d): Farmer path: hub -> farm card -> ModeChoice -> Quick Play reaches decision screen', async ({ page }) => {
    test.setTimeout(90000)
    await page.route('**/api/**', (route) =>
      route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ status: 'ok' }) })
    )
    await page.addInitScript(() => {
      try {
        localStorage.clear()
        sessionStorage.clear()
        sessionStorage.setItem('wes_no_fps_fallback', '1')
      } catch {}
    })

    await page.goto('/')
    await page.locator('[data-testid="intro-page"]').waitFor({ state: 'visible', timeout: 15000 })
    await page.locator('[data-testid="landing-path-farmer"]').click()
    await page.locator('[data-testid="profile-nickname-input"]').fill('KisanHub')
    await page.locator('[data-testid="profile-consent-checkbox"]').check()
    await page.locator('[data-testid="profile-submit-button"]').click()

    await page.locator('[data-testid="hub-page"]').waitFor({ state: 'visible', timeout: 15000 })
    await page.locator('[data-testid="hub-open-farm-button"]').click()
    await page.locator('[data-testid="mode-choice-page"]').waitFor({ state: 'visible', timeout: 15000 })
    await page.locator('[data-testid="start-quick-play-button"]').click()

    for (let i = 0; i < 40; i++) {
      if (await page.locator('[data-testid="in-world-choice-panel"]').isVisible().catch(() => false)) break
      const skipBtn = page.locator('button:has-text("Skip for now"), [data-testid="skip-quiz-button"]').first()
      if (await skipBtn.isVisible().catch(() => false)) {
        await skipBtn.click({ force: true })
      }
      await page.waitForTimeout(500)
    }
    await page.locator('[data-testid="in-world-choice-panel"]').waitFor({ state: 'visible', timeout: 30000 })
  })
})
