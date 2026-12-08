#!/usr/bin/env node
/**
 * scripts/capture_landing_assets.mjs
 * Captures clean HUD-free WebP screenshots from the built app for the landing page.
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { spawn } from 'node:child_process'
import { chromium } from '@playwright/test'
import sharp from 'sharp'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const rootDir = path.resolve(__dirname, '..')
const outDir = path.join(rootDir, 'public', 'intro')

async function waitForServer(url, timeoutMs = 15000) {
  const start = Date.now()
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(url)
      if (res.ok) return
    } catch {
      // retry
    }
    await new Promise((r) => setTimeout(r, 300))
  }
  throw new Error(`Preview server did not start at ${url}`)
}

async function hideAllHud(page) {
  await page.evaluate(() => {
    const styleId = 'capture-hide-hud'
    if (document.getElementById(styleId)) return
    const style = document.createElement('style')
    style.id = styleId
    style.textContent = `
      canvas { visibility: visible !important; }
      [data-testid="in-world-choice-panel"],
      [data-testid="skip-tour-button"],
      [data-testid="watch-village-button"],
      [data-testid="continue-to-report-button"],
      button,
      [role="dialog"],
      [role="status"] {
        opacity: 0 !important;
        pointer-events: none !important;
      }
      div[style*="z-index: 40"],
      div[style*="z-index: 50"],
      div[style*="z-index: 60"],
      div[style*="z-index: 70"],
      div[style*="z-index: 80"],
      div[style*="z-index: 90"] {
        opacity: 0 !important;
      }
    `
    document.head.appendChild(style)
  })
}

async function exportWebpVariants(pngBuffer, baseName, maxBytes = 80 * 1024) {
  const widths = baseName === 'hero' ? [1280] : [1280, 640]
  for (const w of widths) {
    const h = Math.round((w * 9) / 16)
    const fileName = baseName === 'hero' ? 'hero.webp' : `${baseName}-${w}.webp`
    const outPath = path.join(outDir, fileName)
    let quality = 78
    let outBuf = null
    while (quality >= 36) {
      outBuf = await sharp(pngBuffer)
        .resize(w, h, { fit: 'cover', position: 'center' })
        .webp({ quality, effort: 5 })
        .toBuffer()
      if (outBuf.length <= maxBytes) break
      quality -= 8
    }
    fs.writeFileSync(outPath, outBuf)
    console.log(`Saved ${fileName}: ${(outBuf.length / 1024).toFixed(1)} KB (${w}x${h}, q=${quality})`)
  }
}

async function enterDecision(page, baseUrl) {
  await page.addInitScript(() => {
    try {
      sessionStorage.setItem('wes_no_fps_fallback', '1')
    } catch {}
  })
  await page.goto(`${baseUrl}/?noFpsFallback=1`, { waitUntil: 'domcontentloaded' })
  const startBtn = page.locator('[data-testid="start-quick-play-button"], [data-testid="start-3d-button"]').first()
  await startBtn.waitFor({ state: 'visible', timeout: 45000 })
  await page.waitForFunction(
    () => {
      const btn = document.querySelector('[data-testid="start-quick-play-button"], [data-testid="start-3d-button"]')
      return Boolean(btn && !btn.disabled)
    },
    null,
    { timeout: 45000 }
  )
  await startBtn.click()
  console.log('[capture] Clicked start button, waiting for choice panel...')
  for (let i = 0; i < 60; i++) {
    const choiceVisible = await page.locator('[data-testid="in-world-choice-panel"]').isVisible().catch(() => false)
    if (choiceVisible) {
      console.log('[capture] Choice panel visible')
      return
    }
    const skipBtn = page.locator('button:has-text("Skip for now"), [data-testid="skip-quiz-button"]').first()
    if (await skipBtn.isVisible().catch(() => false)) {
      await skipBtn.click({ force: true })
      console.log('[capture] Dismissed pre-check quiz')
    }
    await page.waitForTimeout(500)
  }
  await page.locator('[data-testid="in-world-choice-panel"]').waitFor({ state: 'visible', timeout: 10000 })
}

async function main() {
  fs.mkdirSync(outDir, { recursive: true })
  const port = 4181
  const baseUrl = `http://127.0.0.1:${port}`
  const viteBin = path.join(rootDir, 'node_modules', 'vite', 'bin', 'vite.js')
  const server = spawn(process.execPath, [viteBin, 'preview', '--host', '127.0.0.1', '--port', String(port), '--strictPort'], {
    cwd: rootDir,
    stdio: 'ignore',
  })

  try {
    await waitForServer(baseUrl, 20000)
    const browser = await chromium.launch({
      headless: true,
      args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-webgl'],
    })

    // 1. Hero & Burn + Village Smoke captures
    {
      const context = await browser.newContext({ viewport: { width: 1280, height: 720 } })
      const page = await context.newPage()
      await page.route('**/api/**', (route) =>
        route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ status: 'ok' }) })
      )
      await enterDecision(page, baseUrl)

      // Hero: clean calm farm scene before action
      await hideAllHud(page)
      await page.waitForTimeout(800)
      const heroPng = await page.screenshot({ type: 'png' })
      await exportWebpVariants(heroPng, 'hero', 100 * 1024)
      await page.close()

      // Reload cleanly to trigger Burn
      const page2 = await context.newPage()
      await page2.route('**/api/**', (route) =>
        route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ status: 'ok' }) })
      )
      await enterDecision(page2, baseUrl)
      await page2.locator('[data-testid="choice-option-burn"]').click({ force: true })
      await page2.locator('[data-testid="confirm-choice-button"]').click({ force: true })
      await page2.waitForTimeout(4500)
      await hideAllHud(page2)
      const burnPng = await page2.screenshot({ type: 'png' })
      await exportWebpVariants(burnPng, 'step-burn', 80 * 1024)

      // Wait for smoke to reach village
      await page2.waitForTimeout(8500)
      const smokePng = await page2.screenshot({ type: 'png' })
      await exportWebpVariants(smokePng, 'step-smoke', 80 * 1024)
      await context.close()
    }

    // 2. Happy Seeder capture
    {
      const context = await browser.newContext({ viewport: { width: 1280, height: 720 } })
      const page = await context.newPage()
      await page.route('**/api/**', (route) =>
        route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ status: 'ok' }) })
      )
      await enterDecision(page, baseUrl)
      await page.locator('[data-testid="choice-option-happy_seeder"]').click({ force: true })
      await page.locator('[data-testid="confirm-choice-button"]').click({ force: true })
      await page.waitForTimeout(4500)
      await hideAllHud(page)
      const seederPng = await page.screenshot({ type: 'png' })
      await exportWebpVariants(seederPng, 'step-seeder', 80 * 1024)
      await context.close()
    }

    await browser.close()
  } finally {
    server.kill()
  }
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
