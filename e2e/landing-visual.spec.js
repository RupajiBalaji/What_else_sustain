import path from 'node:path'
import fs from 'node:fs'
import http from 'node:http'
import zlib from 'node:zlib'
import { test, expect } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'

function startGzipDistServer() {
  const distDir = path.resolve(process.cwd(), 'dist')
  const mime = {
    '.html': 'text/html; charset=utf-8',
    '.js': 'application/javascript; charset=utf-8',
    '.css': 'text/css; charset=utf-8',
    '.svg': 'image/svg+xml',
    '.json': 'application/json; charset=utf-8',
    '.webp': 'image/webp',
    '.png': 'image/png',
    '.woff2': 'font/woff2',
  }
  const server = http.createServer((req, res) => {
    const cleanUrl = (req.url || '/').split('?')[0]
    let filePath = path.join(distDir, cleanUrl === '/' ? 'index.html' : cleanUrl.replace(/^\/+/, ''))
    if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
      filePath = path.join(distDir, 'index.html')
    }
    const ext = path.extname(filePath).toLowerCase()
    const raw = fs.readFileSync(filePath)
    const acceptsGzip = (req.headers['accept-encoding'] || '').includes('gzip')
    const compressible = ['.html', '.js', '.css', '.json', '.svg'].includes(ext)
    if (acceptsGzip && compressible && raw.length >= 500) {
      const gz = zlib.gzipSync(raw, { level: 6 })
      res.writeHead(200, {
        'Content-Type': mime[ext] || 'application/octet-stream',
        'Content-Encoding': 'gzip',
        'Content-Length': String(gz.length),
      })
      res.end(gz)
    } else {
      res.writeHead(200, {
        'Content-Type': mime[ext] || 'application/octet-stream',
        'Content-Length': String(raw.length),
      })
      res.end(raw)
    }
  })
  return new Promise((resolve) => {
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address()
      resolve({ server, baseUrl: `http://127.0.0.1:${port}` })
    })
  })
}

async function checkAllVisibleNoOverlapOrClip(page) {
  return page.evaluate(() => {
    const vw = window.innerWidth
    const candidates = Array.from(
      document.querySelectorAll(
        'header a, header button, header select, main h1, main h2, main h3, main p, main button, main figure, footer button, footer select, [data-testid^="landing-"]'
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
      visible.push({ el, id: el.dataset?.testid || `${el.tagName}.${el.className}`, r })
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

test.describe('L1 Landing Page Visual, Accessibility, Budget & Interaction Tests', () => {
  test('T2(a-d,f,h,i,j), T3 & T4: layout alignment, overlap+neg-ctrl, fold, budget, axe, i18n, and full-page screenshots', async ({ page }) => {
    test.setTimeout(90000)
    const gzServer = await startGzipDistServer()

    const early3D = []
    const assetBytes = []
    let trackBeforeEnter = true

    page.on('request', (req) => {
      if (trackBeforeEnter && /FarmScene|vendor-three|vendor-r3f/i.test(req.url())) {
        early3D.push(req.url())
      }
    })
    page.on('response', async (res) => {
      if (!trackBeforeEnter) return
      const url = res.url()
      if (/\.(js|css|woff2)(\?|$)/i.test(url)) {
        try {
          const cl = Number(res.headers()['content-length'] || 0)
          const sizes = await res.request().sizes().catch(() => ({ responseBodySize: 0 }))
          const transferred = cl || sizes.responseBodySize || (await res.body()).length
          assetBytes.push({ url, transferred })
        } catch {}
      }
    })

    await page.route('**/api/**', (route) =>
      route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ status: 'ok' }) })
    )
    await page.addInitScript(() => {
      try {
        localStorage.clear()
        sessionStorage.clear()
      } catch {}
    })

    try {
      await page.goto(gzServer.baseUrl + '/')
      await page.locator('[data-testid="intro-page"]').waitFor({ state: 'visible', timeout: 15000 })

      // Wait briefly for initial paint & CSS/JS, before 3s idle prefetch
      await page.waitForTimeout(800)
      trackBeforeEnter = false

      // T2(h): No 3D chunk requested before Enter
      expect(early3D, `Forbidden 3D chunks loaded before Enter: ${early3D.join(', ')}`).toEqual([])

      // T2(i): Intro JS+CSS+fonts transferred KB <= 150 KB (real gzipped wire size)
      const totalAssetBytes = assetBytes.reduce((sum, x) => sum + x.transferred, 0)
      const totalAssetKB = totalAssetBytes / 1024
      console.log(`[L1 Perf] Transferred gzipped JS+CSS+fonts before Enter: ${totalAssetKB.toFixed(2)} KB`)
      expect(totalAssetKB, `Expected <= 150 KB transferred JS+CSS+fonts, got ${totalAssetKB.toFixed(2)} KB`).toBeLessThanOrEqual(150)

    // T2(b): No horizontal scroll
    const layout = await checkAllVisibleNoOverlapOrClip(page)
    expect(layout.clipped, 'No visible elements should clip horizontally').toEqual([])
    expect(layout.collisions, 'No visible elements should overlap').toEqual([])
    expect(layout.scrollWidth).toBeLessThanOrEqual(layout.vw + 1)

    // T2(a) NEGATIVE CONTROL: forcing two elements to overlap fails the check
    await page.evaluate(() => {
      const boxA = document.createElement('div')
      boxA.id = 'neg-ctrl-a'
      boxA.dataset.testid = 'landing-neg-a'
      boxA.style.cssText = 'position:fixed;left:20px;top:20px;width:100px;height:60px;z-index:999;'
      const boxB = document.createElement('div')
      boxB.id = 'neg-ctrl-b'
      boxB.dataset.testid = 'landing-neg-b'
      boxB.style.cssText = 'position:fixed;left:60px;top:40px;width:100px;height:60px;z-index:999;'
      document.querySelector('main').append(boxA, boxB)
    })
    const negLayout = await checkAllVisibleNoOverlapOrClip(page)
    expect(negLayout.collisions.length, 'Negative control must detect forced overlap').toBeGreaterThan(0)
    await page.evaluate(() => {
      document.getElementById('neg-ctrl-a')?.remove()
      document.getElementById('neg-ctrl-b')?.remove()
    })

    // T2(c): h1 and primary button visible above the fold on 360x640 and 1366x768
    const vp = page.viewportSize()
    if (vp && (vp.width === 360 || vp.width === 1366)) {
      const fold = await page.evaluate(() => {
        const h1 = document.querySelector('[data-testid="intro-tagline"]').getBoundingClientRect()
        const btn = document.querySelector('[data-testid="intro-enter-button"]').getBoundingClientRect()
        return { vh: window.innerHeight, h1Top: h1.top, h1Bottom: h1.bottom, btnBottom: btn.bottom }
      })
      expect(fold.h1Top).toBeGreaterThanOrEqual(0)
      expect(fold.h1Bottom).toBeLessThanOrEqual(fold.vh)
      expect(fold.btnBottom).toBeLessThanOrEqual(fold.vh)
    }

    // T2(d): Every section's left edge aligns to the shared container
    const leftEdges = await page.evaluate(() =>
      Array.from(document.querySelectorAll('.l1-container')).map((el) => Math.round(el.getBoundingClientRect().left))
    )
    expect(leftEdges.length).toBeGreaterThanOrEqual(6)
    for (const x of leftEdges) {
      expect(Math.abs(x - leftEdges[0]), `Container left edge ${x} differs from ${leftEdges[0]}`).toBeLessThanOrEqual(2)
    }

    // T2(f): Coming soon cards are aria-disabled and do not navigate (Homemaker is enabled as of A3-1)
    const homemaker = page.locator('[data-testid="landing-path-homemaker"]')
    await expect(homemaker).not.toHaveAttribute('aria-disabled', 'true')

    const soonMistake = page.locator('[data-testid="landing-mistake-kitchen_food_scraps_bin"]')
    await expect(soonMistake).toHaveAttribute('aria-disabled', 'true')
    await soonMistake.click({ force: true })
    await expect(page.locator('[data-testid="profile-gate"]')).toHaveCount(0)

    // L2-5(c): Computed mistake heading counts match actual rendered cards & playable badges
    const countsCheck = await page.evaluate(() => {
      const summaryText = document.querySelector('[data-testid="landing-learn-summary"]')?.textContent || ''
      const match = summaryText.match(/(\d+)\s+everyday mistakes planned,\s*(\d+)\s+playable now/i)
      const totalCards = document.querySelectorAll('[data-testid^="landing-mistake-"]').length
      const playableCards = Array.from(document.querySelectorAll('[data-testid^="landing-mistake-"]')).filter(
        (el) => el.tagName === 'BUTTON' && el.textContent?.includes('Playable now')
      ).length
      return {
        summaryText,
        headingPlanned: match ? Number(match[1]) : -1,
        headingPlayable: match ? Number(match[2]) : -1,
        totalCards,
        playableCards,
      }
    })
    expect(countsCheck.headingPlanned, `Bad summary: ${countsCheck.summaryText}`).toBe(countsCheck.totalCards)
    expect(countsCheck.headingPlayable, `Bad summary: ${countsCheck.summaryText}`).toBe(countsCheck.playableCards)
    expect(countsCheck.playableCards).toBe(1)
    await expect(page.locator('[data-testid="landing-mistake-farm_straw_alternatives"]')).toHaveCount(0)
    await expect(page.locator('[data-testid="landing-mistake-farm_pump_timing"]')).toHaveCount(0)

    // T3: Zero serious or critical axe-core violations in en
    const axeResults = await new AxeBuilder({ page }).analyze()
    const severe = axeResults.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical')
    expect(severe, `Axe serious/critical violations: ${JSON.stringify(severe.map((v) => v.id))}`).toEqual([])

    // T4: Full-page screenshot in en
    const vpTag = `${vp.width}x${vp.height}`
    await page.screenshot({
      path: path.join('tests/screenshots', `l1-landing-${vpTag}.png`),
      fullPage: true,
      animations: 'disabled',
    })

    // T2(j): Switch to te and hi, verify lang attribute and zero overflow/clipping
    for (const lang of ['te', 'hi']) {
      await page.locator('[data-testid="intro-lang-select"]').selectOption(lang)
      const htmlLang = await page.evaluate(() => document.documentElement.lang)
      expect(htmlLang).toBe(lang)
      const i18nLayout = await checkAllVisibleNoOverlapOrClip(page)
      expect(i18nLayout.clipped, `Clipped elements in ${lang}`).toEqual([])
      expect(i18nLayout.scrollWidth, `Horizontal overflow in ${lang}`).toBeLessThanOrEqual(i18nLayout.vw + 1)
    }
    } finally {
      gzServer.server.close()
    }
  })

  test('T2(e) & T2(g): role card pre-selects ProfileGate step 2 with working Back; Guest sees plain Continue', async ({ page }) => {
    await page.route('**/api/**', (route) =>
      route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ status: 'ok' }) })
    )

    // T2(g): Returning user with nickname "Guest" sees plain "Continue", never "Continue as Guest"
    await page.addInitScript(() => {
      localStorage.setItem(
        'wes_user_profile',
        JSON.stringify({ role: 'farmer', nickname: 'Guest', state: 'Punjab', crop: 'Paddy (Rice)', acres: 5, language: 'en' })
      )
    })
    await page.goto('/')
    const continueBtn = page.locator('[data-testid="intro-continue-button"]')
    await expect(continueBtn).toHaveText('Continue')
    await expect(continueBtn).not.toContainText('Guest')

    // Reset profile via "Not you?" -> ProfileGate, then go back to Intro and test T2(e) role card click
    await page.locator('[data-testid="intro-not-you-button"]').click()
    await page.locator('[data-testid="profile-gate"]').waitFor({ state: 'visible' })
    await page.locator('[data-testid="profile-back-button"]').click()
    await page.locator('[data-testid="intro-page"]').waitFor({ state: 'visible' })

    // T2(e): Click Farmer role card -> skips Step 1 directly to Step 2 ("2 / 2" + state select visible)
    await page.locator('[data-testid="landing-path-farmer"]').click()
    await page.locator('[data-testid="profile-details-form"]').waitFor({ state: 'visible' })
    await expect(page.locator('[data-testid="profile-state-select"]')).toBeVisible()

    // Back returns to Step 1 (role cards)
    await page.locator('[data-testid="profile-back-button"]').click()
    await expect(page.locator('[data-testid="role-card-student"]')).toBeVisible()
  })
})
