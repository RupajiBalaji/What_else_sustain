import { test, expect } from '@playwright/test'

function rectsIntersect(a, b) {
  return !(a.right <= b.left || a.left >= b.right || a.bottom <= b.top || a.top >= b.bottom)
}

async function checkVisibleElementsNoOverlapOrClip(page) {
  const result = await page.evaluate(() => {
    const vw = window.innerWidth
    const vh = window.innerHeight
    const els = Array.from(document.querySelectorAll('h1, h2, button, input, select, [data-testid^="intro-step-"], [data-testid^="intro-topic-"], [data-testid="intro-verified-stat"]'))
    const boxes = []
    const clipped = []
    for (const el of els) {
      const st = window.getComputedStyle(el)
      if (st.display === 'none' || st.visibility === 'hidden' || Number(st.opacity) === 0) continue
      const r = el.getBoundingClientRect()
      if (r.width < 2 || r.height < 2) continue
      if (r.right > vw + 2 || r.left < -2) {
        clipped.push({ tag: el.tagName, testid: el.dataset?.testid || '', left: r.left, right: r.right, vw })
      }
      boxes.push({
        id: el.dataset?.testid || el.tagName,
        left: r.left,
        top: r.top,
        right: r.right,
        bottom: r.bottom
      })
    }
    const collisions = []
    for (let i = 0; i < boxes.length; i++) {
      for (let j = i + 1; j < boxes.length; j++) {
        const a = boxes[i]
        const b = boxes[j]
        // Skip ancestor/descendant pairs if any
        if (!(a.right <= b.left || a.left >= b.right || a.bottom <= b.top || a.top >= b.bottom)) {
          collisions.push({ a: a.id, b: b.id })
        }
      }
    }
    return { count: boxes.length, clipped, collisions, scrollWidth: document.documentElement.scrollWidth, vw }
  })
  expect(result.clipped).toEqual([])
  expect(result.collisions).toEqual([])
  expect(result.scrollWidth).toBeLessThanOrEqual(result.vw + 2)
}

test.describe('Round 6 Intro & Profile Flow', () => {
  test('intro paints without loading FarmScene, checks layout, completes Farmer/Student/Citizen forms, and supports returning user & bypass links', async ({ page }) => {
    test.setTimeout(120000)

    const hasForbidden3DChunk = (urls) =>
      urls.some((u) => /FarmScene|vendor-three|vendor-r3f/i.test(u))

    const early3DRequests = []
    let trackEarly = true
    page.on('request', (req) => {
      if (trackEarly && /FarmScene|vendor-three|vendor-r3f/i.test(req.url())) {
        early3DRequests.push(req.url())
      }
    })

    await page.route('**/api/**', async (route) => {
      await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ status: 'ok' }) })
    })

    await page.addInitScript(() => {
      try { localStorage.clear(); sessionStorage.clear(); sessionStorage.setItem('wes_no_fps_fallback', '1') } catch {}
    })

    // 1. Visit "/" -> IntroPage must paint without loading FarmScene, vendor-three, or vendor-r3f
    await page.goto('/')
    await page.locator('[data-testid="intro-page"]').waitFor({ state: 'visible', timeout: 15000 })
    const introTop = await page.locator('[data-testid="intro-page"]').evaluate((el) => el.getBoundingClientRect().top)
    expect(introTop, 'IntroPage must start at y=0 with no top cream strip').toBe(0)
    await expect(page.locator('[data-testid="intro-tagline"]')).toContainText('Make the mistake. Understand it. Choose what else.')
    await expect(page.locator('[data-testid="intro-verified-stat"]')).toContainText('NPMCR')
    expect(hasForbidden3DChunk(early3DRequests), `3D chunks must NOT load before Enter/idle prefetch: ${early3DRequests.join(', ')}`).toBe(false)
    // Negative control: check must fail when vendor-three or vendor-r3f is present
    expect(hasForbidden3DChunk(['/assets/vendor-three-test.js'])).toBe(true)
    expect(hasForbidden3DChunk(['/assets/vendor-r3f-test.js'])).toBe(true)
    trackEarly = false

    await checkVisibleElementsNoOverlapOrClip(page)

    // Negative control: overlapping boxes must trigger failure
    expect(rectsIntersect({ left: 10, top: 10, right: 100, bottom: 50 }, { left: 50, top: 20, right: 140, bottom: 70 })).toBe(true)

    // 2. Click Enter -> ProfileGate Step 1 (Role cards)
    await page.locator('[data-testid="intro-enter-button"]').click()
    await page.locator('[data-testid="profile-gate"]').waitFor({ state: 'visible', timeout: 10000 })
    await checkVisibleElementsNoOverlapOrClip(page)

    // Test Student Under-13 form, then Back
    await page.locator('[data-testid="role-card-student"]').click()
    await page.locator('[data-testid="profile-age-select"]').selectOption('under_13')
    await expect(page.locator('[data-testid="profile-under13-notice"]')).toBeVisible()
    await expect(page.locator('[data-testid="profile-nickname-input"]')).toHaveCount(0)
    await page.locator('[data-testid="profile-back-button"]').click()

    // Test Citizen form, then Back
    await page.locator('[data-testid="role-card-citizen"]').click()
    await page.locator('[data-testid="profile-age-select"]').selectOption('25_plus')
    await page.locator('[data-testid="profile-place-select"]').selectOption('Town')
    await page.locator('[data-testid="profile-back-button"]').click()

    // Complete Farmer form -> enters 3D game
    await page.locator('[data-testid="role-card-farmer"]').click()
    await page.locator('[data-testid="profile-state-select"]').selectOption('Telangana')
    await page.locator('[data-testid="profile-acres-input"]').fill('6')
    await page.locator('[data-testid="profile-nickname-input"]').fill('KisanOne')
    await page.locator('[data-testid="profile-consent-checkbox"]').check()
    await checkVisibleElementsNoOverlapOrClip(page)
    await page.locator('[data-testid="profile-submit-button"]').click()

    // Reaches Hub -> Farm card -> ModeChoice -> Quick Play -> Decision panel
    await page.locator('[data-testid="hub-page"]').waitFor({ state: 'visible', timeout: 15000 })
    await page.locator('[data-testid="hub-open-farm-button"]').click()
    const startBtn = page.locator('[data-testid="start-quick-play-button"], [data-testid="start-3d-button"]').first()
    await startBtn.waitFor({ state: 'visible', timeout: 60000 })
    await startBtn.click()

    const skipQuizBtn = page.locator('button:has-text("Skip for now"), [data-testid="skip-quiz-button"]').first()
    try {
      await skipQuizBtn.waitFor({ state: 'visible', timeout: 4000 })
      await skipQuizBtn.click()
    } catch {}

    await page.locator('[data-testid="in-world-choice-panel"]').waitFor({ state: 'visible', timeout: 30000 })
    await expect(page.locator('[data-testid="in-world-choice-panel"]')).toContainText('Your farm')
  })

  test('returning user sees Continue as <nickname>, and ?demo=1 / ?noFpsFallback=1 bypass intro', async ({ page }) => {
    test.setTimeout(60000)
    await page.route('**/api/**', async (route) => {
      await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ status: 'ok' }) })
    })

    await page.addInitScript(() => {
      localStorage.setItem('wes_user_profile', JSON.stringify({
        role: 'citizen',
        ageBand: '25_plus',
        placeType: 'City',
        nickname: 'Asha',
        language: 'en',
        consentAccepted: true
      }))
    })

    await page.goto('/')
    await expect(page.locator('[data-testid="intro-continue-button"]')).toContainText('Continue as Asha')
    await expect(page.locator('[data-testid="intro-not-you-button"]')).toBeVisible()

    // ?noFpsFallback=1 bypasses intro
    await page.goto('/?noFpsFallback=1')
    await expect(page.locator('[data-testid="intro-page"]')).toHaveCount(0)
    await page.locator('[data-testid="start-quick-play-button"], [data-testid="start-3d-button"]').first().waitFor({ state: 'visible', timeout: 45000 })

    // ?demo=1 bypasses intro
    await page.goto('/?demo=1')
    await expect(page.locator('[data-testid="intro-page"]')).toHaveCount(0)
  })
})
