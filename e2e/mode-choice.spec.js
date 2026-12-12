import fs from 'node:fs'
import path from 'node:path'
import { test, expect } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'

const scenariosData = JSON.parse(
  fs.readFileSync(path.resolve('src/data/scenarios.json'), 'utf8')
)

async function checkVisibleElementsNoOverlapOrClip(page) {
  return page.evaluate(() => {
    const vw = window.innerWidth
    const candidates = Array.from(
      document.querySelectorAll(
        'header span, header button, header select, main h1, main h2, main p, main li, main button, main input, footer span'
      )
    )
    const visible = []
    const clipped = []

    for (const el of candidates) {
      if (el.classList.contains('l1-skip-link')) continue
      const st = window.getComputedStyle(el)
      if (st.display === 'none' || st.visibility === 'hidden' || Number(st.opacity) === 0) continue
      const r = el.getBoundingClientRect()
      if (r.width < 2 || r.height < 2) continue
      if (r.right > vw + 2 || r.left < -2) {
        clipped.push({ tag: el.tagName, testid: el.dataset?.testid || '', left: r.left, right: r.right, vw })
      }
      visible.push({ el, id: el.dataset?.testid || `${el.tagName}`, r })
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

    return {
      count: visible.length,
      clipped,
      collisions,
      scrollWidth: document.documentElement.scrollWidth,
      vw,
    }
  })
}

async function navigateToModeChoice(page) {
  await page.locator('[data-testid="landing-path-farmer"]').click()
  await page.locator('[data-testid="profile-nickname-input"]').fill('KisanOne')
  await page.locator('[data-testid="profile-consent-checkbox"]').check()
  await page.locator('[data-testid="profile-submit-button"]').click()
  await page.locator('[data-testid="hub-page"]').waitFor({ state: 'visible', timeout: 15000 })
  await page.locator('[data-testid="hub-open-farm-button"]').click()
  await page.locator('[data-testid="mode-choice-page"]').waitFor({ state: 'visible', timeout: 15000 })
}

test.describe('L2 Mode Choice Screen', () => {
  test('T1(a-d,f,g,h), T3 & T5: dark UI, zero mascot/emoji, layout+neg-ctrl, scenario list, no 3D chunk, axe, and screenshots', async ({ page }) => {
    test.setTimeout(90000)

    const early3D = []
    let trackBefore3DChoice = true
    page.on('request', (req) => {
      if (trackBefore3DChoice && /FarmScene|vendor-three|vendor-r3f/i.test(req.url())) {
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
    await navigateToModeChoice(page)

    // T1(h): No 3D chunk requested before choosing a 3D option
    await page.waitForTimeout(300)
    expect(early3D, `3D chunks loaded before choosing 3D: ${early3D.join(', ')}`).toEqual([])

    // T1(a): No mascot image and no emoji characters in visible text
    await expect(page.locator('[data-testid="mode-choice-page"] img')).toHaveCount(0)
    const visibleText = await page.locator('[data-testid="mode-choice-page"]').innerText()
    const emojiMatch = visibleText.match(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u)
    expect(emojiMatch, `Found forbidden emoji in visible text: ${emojiMatch?.[0]}`).toBeNull()

    // T1(b): Existing testids present and enabled
    for (const tid of [
      'start-quick-play-button',
      'start-full-season-button',
      'switch-to-lite-button',
      'student-class-code-input',
      'open-your-farm-button',
      'mode-choice-tip',
    ]) {
      await expect(page.locator(`[data-testid="${tid}"]`)).toBeVisible()
    }

    // T1(f): 2D challenge titles match src/data/scenarios.json
    const renderedTitles = await page.locator('[data-testid^="mode-choice-2d-item-"]').allInnerTexts()
    expect(renderedTitles).toEqual(scenariosData.map((s) => s.title.en))

    // T1(g): Dark background luminance check (< 0.15)
    const luminances = await page.evaluate(() => {
      const parseLum = (sel) => {
        const bg = window.getComputedStyle(document.querySelector(sel)).backgroundColor
        const m = bg.match(/\d+/g)?.map(Number) || [255, 255, 255]
        return (0.2126 * m[0] + 0.7152 * m[1] + 0.0722 * m[2]) / 255
      }
      return {
        page: parseLum('[data-testid="mode-choice-page"]'),
        card3d: parseLum('[data-testid="mode-choice-card-3d"]'),
        cardLite: parseLum('[data-testid="mode-choice-card-lite"]'),
      }
    })
    expect(luminances.page).toBeLessThan(0.15)
    expect(luminances.card3d).toBeLessThan(0.15)
    expect(luminances.cardLite).toBeLessThan(0.15)

    // T1(c) & (d): No overlap, no clipping, no horizontal scroll
    const layout = await checkVisibleElementsNoOverlapOrClip(page)
    expect(layout.clipped).toEqual([])
    expect(layout.collisions).toEqual([])
    expect(layout.scrollWidth).toBeLessThanOrEqual(layout.vw + 1)

    // Negative control: forced overlap must fail check
    await page.evaluate(() => {
      const a = document.createElement('span')
      a.id = 'l2-neg-a'
      a.style.cssText = 'position:fixed;left:20px;top:20px;width:90px;height:40px;z-index:999;'
      a.textContent = 'A'
      const b = document.createElement('span')
      b.id = 'l2-neg-b'
      b.style.cssText = 'position:fixed;left:50px;top:30px;width:90px;height:40px;z-index:999;'
      b.textContent = 'B'
      document.querySelector('header').append(a, b)
    })
    const neg = await checkVisibleElementsNoOverlapOrClip(page)
    expect(neg.collisions.length).toBeGreaterThan(0)
    await page.evaluate(() => {
      document.getElementById('l2-neg-a')?.remove()
      document.getElementById('l2-neg-b')?.remove()
    })

    // T3: Zero serious/critical axe-core violations
    const axe = await new AxeBuilder({ page }).analyze()
    const severe = axe.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical')
    expect(severe, `Axe violations: ${JSON.stringify(severe.map((v) => v.id))}`).toEqual([])

    // T5: Screenshot on this viewport
    const vp = page.viewportSize()
    await page.screenshot({
      path: path.join('tests/screenshots', `l2-mode-choice-${vp.width}x${vp.height}.png`),
      fullPage: true,
      animations: 'disabled',
    })

    // L2-4: Switch language to te and hi -> html lang updates and no horizontal clipping
    for (const lang of ['te', 'hi']) {
      await page.locator('[data-testid="mode-choice-lang-select"]').selectOption(lang)
      expect(await page.evaluate(() => document.documentElement.lang)).toBe(lang)
      const i18nLayout = await checkVisibleElementsNoOverlapOrClip(page)
      expect(i18nLayout.clipped).toEqual([])
      expect(i18nLayout.scrollWidth).toBeLessThanOrEqual(i18nLayout.vw + 1)
    }

    // T1(e) part 1: Open General / 2D Mode opens 2D VillageMapHome without loading 3D
    await page.locator('[data-testid="switch-to-lite-button"]').click()
    await expect(page.getByText('The Farm & Straw Field')).toBeVisible({ timeout: 15000 })
    expect(early3D).toEqual([])
    trackBefore3DChoice = false
  })

  test('T1(e) part 2 & L2-2: Change role returns to ProfileGate, and Quick Play in 3D reaches decision screen', async ({ page }) => {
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
    await navigateToModeChoice(page)

    // Change role link returns to ProfileGate
    await page.locator('[data-testid="mode-choice-change-role"]').click()
    await page.locator('[data-testid="profile-gate"]').waitFor({ state: 'visible' })
    await page.locator('[data-testid="role-card-farmer"]').click()
    await page.locator('[data-testid="profile-nickname-input"]').fill('KisanTwo')
    await page.locator('[data-testid="profile-consent-checkbox"]').check()
    await page.locator('[data-testid="profile-submit-button"]').click()
    await page.locator('[data-testid="hub-page"]').waitFor({ state: 'visible', timeout: 15000 })
    await page.locator('[data-testid="hub-open-farm-button"]').click()
    await page.locator('[data-testid="mode-choice-page"]').waitFor({ state: 'visible' })

    // Quick Play in 3D reaches in-world-choice-panel
    await page.locator('[data-testid="start-quick-play-button"]').click()
    for (let i = 0; i < 40; i++) {
      const choiceVis = await page.locator('[data-testid="in-world-choice-panel"]').isVisible().catch(() => false)
      if (choiceVis) break
      const skipBtn = page.locator('button:has-text("Skip for now"), [data-testid="skip-quiz-button"]').first()
      if (await skipBtn.isVisible().catch(() => false)) {
        await skipBtn.click({ force: true })
      }
      await page.waitForTimeout(500)
    }
    await page.locator('[data-testid="in-world-choice-panel"]').waitFor({ state: 'visible', timeout: 30000 })
  })

  test('L2.1: student and citizen see 3D recommended; deviceMemory<=2 moves badge to lightweight with slow hint', async ({ page }) => {
    await page.route('**/api/**', (route) =>
      route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ status: 'ok' }) })
    )

    // 1. Student with deviceMemory undefined -> 3D recommended
    await page.addInitScript(() => {
      Object.defineProperty(navigator, 'deviceMemory', { get: () => undefined, configurable: true })
      Object.defineProperty(navigator, 'hardwareConcurrency', { get: () => 8, configurable: true })
      localStorage.setItem('wes_user_profile', JSON.stringify({ role: 'student', ageBand: '13_17', language: 'en' }))
    })
    await page.goto('/')
    await page.locator('[data-testid="intro-continue-button"]').click()
    await page.locator('[data-testid="hub-page"]').waitFor({ state: 'visible', timeout: 15000 })
    await page.locator('[data-testid="hub-open-farm-button"]').click()
    await page.locator('[data-testid="mode-choice-page"]').waitFor({ state: 'visible' })
    await expect(page.locator('[data-testid="mode-choice-card-3d"] [data-testid="mode-choice-recommended-badge"]')).toBeVisible()
    await expect(page.locator('[data-testid="mode-choice-card-lite"] [data-testid="mode-choice-recommended-badge"]')).toHaveCount(0)

    // 2. Citizen with deviceMemory undefined -> 3D recommended
    await page.addInitScript(() => {
      localStorage.setItem('wes_user_profile', JSON.stringify({ role: 'citizen', ageBand: '25_plus', language: 'en' }))
    })
    await page.goto('/')
    await page.locator('[data-testid="intro-continue-button"]').click()
    await page.locator('[data-testid="hub-page"]').waitFor({ state: 'visible', timeout: 15000 })
    await page.locator('[data-testid="hub-open-farm-button"]').click()
    await page.locator('[data-testid="mode-choice-page"]').waitFor({ state: 'visible' })
    await expect(page.locator('[data-testid="mode-choice-card-3d"] [data-testid="mode-choice-recommended-badge"]')).toBeVisible()

    // 3. deviceMemory forced to 2 -> lightweight card recommended and slow hint visible
    await page.addInitScript(() => {
      Object.defineProperty(navigator, 'deviceMemory', { get: () => 2, configurable: true })
    })
    await page.goto('/')
    await page.locator('[data-testid="intro-continue-button"]').click()
    await page.locator('[data-testid="hub-page"]').waitFor({ state: 'visible', timeout: 15000 })
    await page.locator('[data-testid="hub-open-farm-button"]').click()
    await page.locator('[data-testid="mode-choice-page"]').waitFor({ state: 'visible' })
    await expect(page.locator('[data-testid="mode-choice-card-lite"] [data-testid="mode-choice-recommended-badge"]')).toBeVisible()
    await expect(page.locator('[data-testid="mode-choice-card-3d"] [data-testid="mode-choice-recommended-badge"]')).toHaveCount(0)
    await expect(page.locator('[data-testid="mode-choice-slow-device-hint"]')).toContainText('This device may run 3D slowly.')
  })
})
