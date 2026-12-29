import fs from 'node:fs'
import path from 'node:path'
import zlib from 'node:zlib'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const rootDir = path.resolve(__dirname, '..')

export const BUDGETS_KB = {
  intro: 150,
  finder: 60,
  minisim: 80,
}

export function evaluateBudgets(measured) {
  const errors = []
  for (const [name, limitKb] of Object.entries(BUDGETS_KB)) {
    const item = measured[name]
    if (!item || item.bytes <= 0) {
      errors.push(`Missing measured chunk(s) for "${name}"`)
      continue
    }
    const kb = item.bytes / 1024
    if (kb > limitKb) {
      errors.push(`${name} bundle ${kb.toFixed(2)} KB gz exceeds ${limitKb} KB limit`)
    }
    if (item.hasThree) {
      errors.push(`${name} bundle must not reference three or @react-three`)
    }
  }
  return { ok: errors.length === 0, errors }
}

function gzipSize(filePath) {
  const buf = fs.readFileSync(filePath)
  return zlib.gzipSync(buf, { level: 9 }).length
}

function hasThreeReference(source) {
  // Vite records filenames for lazy routes in an inert dependency table.
  // Exclude only that string array. Static imports and renderer code still count.
  const text = source.replace(/^(const __vite__mapDeps=.{0,90}?m\.f=)\[(?:"assets\/[\w./-]+",?)+\]/, '$1[]')
  return /vendor-three|vendor-r3f|@react-three|THREE\.WebGLRenderer/i.test(text)
}

export function measureDistBudgets(distDir = path.join(rootDir, 'dist')) {
  const indexHtmlPath = path.join(distDir, 'index.html')
  const assetsDir = path.join(distDir, 'assets')
  if (!fs.existsSync(indexHtmlPath) || !fs.existsSync(assetsDir)) {
    throw new Error('dist/ not found. Run "npm run build" first.')
  }

  const html = fs.readFileSync(indexHtmlPath, 'utf8')
  const files = fs.readdirSync(assetsDir)

  const introFiles = new Set()
  const assetMatches = html.matchAll(/\/assets\/([A-Za-z0-9._-]+\.(?:js|css))/g)
  for (const m of assetMatches) introFiles.add(m[1])
  for (const f of files) {
    if (/^IntroPage-.*\.js$/.test(f) || /^landing-.*\.(js|css)$/.test(f)) {
      introFiles.add(f)
    }
    if (/^index-.*\.js$/.test(f)) {
      const content = fs.readFileSync(path.join(assetsDir, f), 'utf8')
      if (content.includes('kitchen_food_scraps_bin') && content.includes('farm_burning_crop_residue')) {
        introFiles.add(f)
      }
    }
  }

  const finderFiles = new Set()
  const minisimFiles = new Set()
  for (const f of files) {
    if (!/\.(js|css)$/.test(f)) continue
    const text = fs.readFileSync(path.join(assetsDir, f), 'utf8')
    if (text.includes('finder-mistake-detail') || text.includes('.f-root')) finderFiles.add(f)
    if (text.includes('minisim-player') || text.includes('.ms-root')) minisimFiles.add(f)
  }

  const sumGroup = (set) => {
    let bytes = 0
    let hasThree = false
    const list = [...set].sort()
    for (const f of list) {
      const full = path.join(assetsDir, f)
      bytes += gzipSize(full)
      if (hasThreeReference(f) || (f.endsWith('.js') && hasThreeReference(fs.readFileSync(full, 'utf8')))) hasThree = true
    }
    return { bytes, files: list, hasThree }
  }

  return {
    intro: sumGroup(introFiles),
    finder: sumGroup(finderFiles),
    minisim: sumGroup(minisimFiles),
  }
}

function runSelfTests() {
  const table = 'const __vite__mapDeps=(i,m=__vite__mapDeps,d=(m.f||(m.f=["assets/vendor-three-demo.js"])))=>i.map(i=>d[i]);'
  if (hasThreeReference(table) || !hasThreeReference(table + 'import "./vendor-three-demo.js";') ||
      !hasThreeReference('import "@react-three/fiber";') || !hasThreeReference('new THREE.WebGLRenderer()')) {
    throw new Error('Failed to distinguish lazy route metadata from 3D imports')
  }
  const over = evaluateBudgets({
    intro: { bytes: 160 * 1024, hasThree: false },
    finder: { bytes: 20 * 1024, hasThree: false },
    minisim: { bytes: 20 * 1024, hasThree: false },
  })
  if (over.ok) throw new Error('Negative control failed: expected over-budget intro to fail')

  const withThree = evaluateBudgets({
    intro: { bytes: 100 * 1024, hasThree: false },
    finder: { bytes: 20 * 1024, hasThree: true },
    minisim: { bytes: 20 * 1024, hasThree: false },
  })
  if (withThree.ok) throw new Error('Negative control failed: expected three reference in finder to fail')
  console.log('✅ check_budgets negative-control self-tests passed.')
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)
if (isMain) {
  if (process.argv.includes('--self-test')) {
    runSelfTests()
  }
  const measured = measureDistBudgets()
  const res = evaluateBudgets(measured)
  for (const [k, v] of Object.entries(measured)) {
    console.log(`  ${k}: ${(v.bytes / 1024).toFixed(2)} KB gz (${v.files.join(', ')})`)
  }
  if (!res.ok) {
    console.error('❌ Budget check failed:')
    for (const err of res.errors) console.error(' -', err)
    process.exit(1)
  }
  console.log('✅ Bundle budgets passed (intro <= 150 KB, finder <= 60 KB, minisim <= 80 KB, zero three).')
}
