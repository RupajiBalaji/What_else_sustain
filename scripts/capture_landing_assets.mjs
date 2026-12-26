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

const shots = { hero: 11900, 'step-burn': 17400, 'step-smoke': 24400, 'step-seeder': 41300 }
fs.mkdirSync(outDir, { recursive: true })
async function render(capture) {
  for (const [name, ms] of Object.entries(shots)) {
    await exportWebpVariants(await capture(ms), name, (name === 'hero' ? 100 : 80) * 1024)
  }
}

if (process.argv[2] === '--from') {
  await render(ms => fs.readFileSync(path.join(process.argv[3], 'demo-' + ms + '.png')))
} else {
  const base = 'http://127.0.0.1:4181'
  const server = spawn(process.execPath, [path.join(rootDir, 'node_modules/vite/bin/vite.js'),
    'preview', '--host', '127.0.0.1', '--port', '4181', '--strictPort'], { cwd: rootDir })
  let browser
  try {
    await waitForServer(base)
    browser = await chromium.launch({ executablePath: process.env.CHROME_PATH })
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 } })
    await page.addInitScript(() => localStorage.setItem('wes_3d_quality','high'))
    await page.goto(base + '/demo?demo=1')
    await page.getByTestId('demo-pause').click()
    await page.addStyleTag({ content: '.farm-demo{opacity:0!important}' })
    await render(async ms => {
      await page.locator('.demo-clock input').fill(String(ms))
      await page.waitForTimeout(1100)
      return page.screenshot()
    })
  } finally {
    server.kill()
    await browser?.close()
  }
}
