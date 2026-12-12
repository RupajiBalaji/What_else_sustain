import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { FINDER_STRINGS } from '../src/modules/finder/strings.js'
import { MINISIM_STRINGS } from '../src/modules/minisim/strings.js'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const rootDir = path.resolve(__dirname, '..')

function flattenKeys(obj, prefix = '') {
  const keys = []
  if (!obj || typeof obj !== 'object') return keys
  for (const [k, v] of Object.entries(obj)) {
    if (k === 'needs_review') continue
    const p = prefix ? `${prefix}.${k}` : k
    if (v && typeof v === 'object' && !Array.isArray(v)) {
      keys.push(...flattenKeys(v, p))
    } else {
      keys.push(p)
    }
  }
  return keys.sort()
}

export function checkObjectParity(obj, label) {
  const errors = []
  if (!obj || typeof obj !== 'object') {
    return [`${label}: must be an object`]
  }
  const enKeys = flattenKeys(obj.en)
  if (enKeys.length === 0) {
    return [`${label}: missing en keys`]
  }
  for (const lang of ['te', 'hi']) {
    const langKeys = flattenKeys(obj[lang])
    const missing = enKeys.filter((k) => !langKeys.includes(k))
    const extra = langKeys.filter((k) => !enKeys.includes(k))
    if (missing.length > 0) errors.push(`${label}.${lang}: missing keys: ${missing.join(', ')}`)
    if (extra.length > 0) errors.push(`${label}.${lang}: extra keys: ${extra.join(', ')}`)
  }
  return errors
}

function collectLocalizedObjects(node, currentPath, out = []) {
  if (!node || typeof node !== 'object') return out
  if (Array.isArray(node)) {
    node.forEach((item, idx) => collectLocalizedObjects(item, `${currentPath}[${idx}]`, out))
    return out
  }
  if ('en' in node || 'te' in node || 'hi' in node) {
    out.push({ path: currentPath, node })
    return out
  }
  for (const [k, v] of Object.entries(node)) {
    collectLocalizedObjects(v, currentPath ? `${currentPath}.${k}` : k, out)
  }
  return out
}

export function checkI18nModules({ finder = FINDER_STRINGS, minisim = MINISIM_STRINGS, simsDir = path.join(rootDir, 'src/content/sims') } = {}) {
  const errors = []
  errors.push(...checkObjectParity(finder, 'finder.strings'))
  errors.push(...checkObjectParity(minisim, 'minisim.strings'))

  if (fs.existsSync(simsDir)) {
    const simFiles = fs.readdirSync(simsDir).filter((f) => f.endsWith('.json')).sort()
    for (const file of simFiles) {
      const data = JSON.parse(fs.readFileSync(path.join(simsDir, file), 'utf8'))
      const localized = collectLocalizedObjects(data, `sims/${file}`)
      for (const { path: p, node } of localized) {
        for (const lang of ['en', 'te', 'hi']) {
          if (typeof node[lang] !== 'string' || !node[lang].trim()) {
            errors.push(`${p}.${lang}: must be a non-empty string`)
          }
        }
      }
    }
  }

  return { ok: errors.length === 0, errors }
}

function runSelfTests() {
  const bad = checkI18nModules({
    finder: { en: { title: 'Hi' }, te: {}, hi: { title: 'नमस्ते' } },
    minisim: MINISIM_STRINGS,
    simsDir: '__nonexistent__',
  })
  if (bad.ok) throw new Error('Negative control failed: expected missing te key in finder to fail')
  console.log('✅ check_i18n_modules negative-control self-test passed.')
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)
if (isMain) {
  if (process.argv.includes('--self-test')) {
    runSelfTests()
  }
  const res = checkI18nModules()
  if (!res.ok) {
    console.error('❌ Module i18n parity check failed:')
    for (const err of res.errors) console.error(' -', err)
    process.exit(1)
  }
  console.log('✅ Module i18n parity passed (en, te, hi for finder, minisim, and sims).')
}
