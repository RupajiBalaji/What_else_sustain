#!/usr/bin/env node
/**
 * scripts/audit_content.mjs
 * Audits src/content/{sources.json,mistakes,questions,sims} against src/content/_schema
 * and enforces the prose-number guard + allowlist check.
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  LANG_KEYS,
  validateSource,
  validateMistake,
  validateQuestion,
  validateSimSpec,
} from '../src/content/_schema/index.js'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const defaultRoot = path.resolve(__dirname, '..')

const PROSE_NUMBER_PATTERNS = [
  { name: 'Unicode decimal digit (\\p{Nd})', re: /\p{Nd}/u },
  { name: 'percent symbol (%)', re: /%/ },
  { name: 'rupee sign (₹)', re: /\u20B9/ },
  { name: 'currency code (Rs/INR)', re: /\b(?:rs|inr)\b/i },
  { name: 'word "percent" / "per cent"', re: /\bper\s*cent\b/i },
  {
    name: 'English number word',
    re: /\b(?:two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety|hundred|thousand|lakh|crore|million|billion|dozen)\b/i,
  },
]

function findProseNumberViolation(text) {
  for (const { name, re } of PROSE_NUMBER_PATTERNS) {
    if (re.test(text)) return name
  }
  return null
}

function readJsonItems(dirPath) {
  if (!fs.existsSync(dirPath)) return []
  const entries = fs.readdirSync(dirPath, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))
  const items = []
  for (const entry of entries) {
    if (!entry.isFile() || !entry.name.endsWith('.json')) continue
    const fullPath = path.join(dirPath, entry.name)
    const parsed = JSON.parse(fs.readFileSync(fullPath, 'utf8'))
    const arr = Array.isArray(parsed) ? parsed : [parsed]
    for (const item of arr) {
      items.push({ file: entry.name, data: item })
    }
  }
  return items
}

function checkLocalizedStrings(obj, fileRel, objPath, errors, allowlistEntries, matchedAllowlist) {
  if (obj === null || typeof obj !== 'object') return
  if (Array.isArray(obj)) {
    obj.forEach((el, idx) => checkLocalizedStrings(el, fileRel, `${objPath}[${idx}]`, errors, allowlistEntries, matchedAllowlist))
    return
  }

  if (typeof obj.en === 'string' && typeof obj.te === 'string' && typeof obj.hi === 'string') {
    // 1. Translation honesty check
    const enTrim = obj.en.trim()
    const teSame = obj.te.trim() === enTrim
    const hiSame = obj.hi.trim() === enTrim
    if ((teSame || hiSame) && obj.needs_review !== true) {
      errors.push(`${fileRel} (${objPath}): te/hi matches English text without needs_review: true`)
    }

    // 2. Prose-number guard across en, te, hi
    for (const lang of LANG_KEYS) {
      const text = obj[lang]
      const fieldPath = objPath ? `${objPath}.${lang}` : lang
      const violationReason = findProseNumberViolation(text)
      if (violationReason) {
        const matchIdx = allowlistEntries.findIndex(
          (entry) => entry.file === fileRel && entry.path === fieldPath && entry.text === text
        )
        if (matchIdx !== -1) {
          matchedAllowlist.add(matchIdx)
        } else {
          errors.push(
            `${fileRel} [${fieldPath}]: prose-number guard (${violationReason}) in "${text}"`
          )
        }
      }
    }
  }

  for (const [k, v] of Object.entries(obj)) {
    if (k === 'en' || k === 'te' || k === 'hi' || k === 'needs_review') continue
    const nextPath = objPath ? `${objPath}.${k}` : k
    checkLocalizedStrings(v, fileRel, nextPath, errors, allowlistEntries, matchedAllowlist)
  }
}

export function auditContent(rootDir = defaultRoot) {
  const contentDir = path.join(rootDir, 'src', 'content')
  const errors = []

  // Load prose-number allowlist
  const allowlistPath = path.join(contentDir, '_schema', 'prose-number-allowlist.json')
  let allowlistEntries = []
  if (fs.existsSync(allowlistPath)) {
    const parsedAllow = JSON.parse(fs.readFileSync(allowlistPath, 'utf8'))
    if (!Array.isArray(parsedAllow)) {
      errors.push('prose-number-allowlist.json must be a JSON array')
    } else {
      allowlistEntries = parsedAllow
      allowlistEntries.forEach((entry, idx) => {
        if (
          !entry ||
          typeof entry.file !== 'string' || !entry.file.trim() ||
          typeof entry.path !== 'string' || !entry.path.trim() ||
          typeof entry.text !== 'string' || !entry.text.trim() ||
          typeof entry.reason !== 'string' || !entry.reason.trim()
        ) {
          errors.push(`prose-number-allowlist.json[${idx}]: must have non-empty file, path, text, and reason`)
        }
      })
    }
  }
  const matchedAllowlist = new Set()

  // 1. Sources
  const sourcesPath = path.join(contentDir, 'sources.json')
  const sourceIds = new Set()
  let sourceCount = 0
  if (fs.existsSync(sourcesPath)) {
    const parsed = JSON.parse(fs.readFileSync(sourcesPath, 'utf8'))
    const list = Array.isArray(parsed) ? parsed : Array.isArray(parsed?.sources) ? parsed.sources : []
    sourceCount = list.length
    list.forEach((src, idx) => {
      const res = validateSource(src)
      if (!res.ok) {
        errors.push(...res.errors.map((e) => `sources.json[${idx}]: ${e}`))
      } else if (sourceIds.has(src.id)) {
        errors.push(`sources.json[${idx}]: duplicate source.id "${src.id}"`)
      } else {
        sourceIds.add(src.id)
      }
    })
  }

  // 2. Mistakes
  const mistakeItems = readJsonItems(path.join(contentDir, 'mistakes'))
  const mistakeIds = new Set()
  for (const { file, data } of mistakeItems) {
    const fileRel = `mistakes/${file}`
    const res = validateMistake(data, { sourceIds })
    if (!res.ok) {
      errors.push(...res.errors.map((e) => `${fileRel}: ${e}`))
    }
    if (data?.id) {
      if (mistakeIds.has(data.id)) {
        errors.push(`${fileRel}: duplicate mistake.id "${data.id}"`)
      }
      mistakeIds.add(data.id)
    }
    checkLocalizedStrings(data, fileRel, '', errors, allowlistEntries, matchedAllowlist)
  }

  // 3. Questions
  const questionItems = readJsonItems(path.join(contentDir, 'questions'))
  const questionIds = new Set()
  for (const { file, data } of questionItems) {
    const fileRel = `questions/${file}`
    const res = validateQuestion(data, { mistakeIds })
    if (!res.ok) {
      errors.push(...res.errors.map((e) => `${fileRel}: ${e}`))
    }
    if (data?.id) {
      if (questionIds.has(data.id)) {
        errors.push(`${fileRel}: duplicate question.id "${data.id}"`)
      }
      questionIds.add(data.id)
    }
    checkLocalizedStrings(data, fileRel, '', errors, allowlistEntries, matchedAllowlist)
  }

  // 4. Sims
  const simItems = readJsonItems(path.join(contentDir, 'sims'))
  const simIds = new Set()
  for (const { file, data } of simItems) {
    const fileRel = `sims/${file}`
    const res = validateSimSpec(data, { sourceIds, mistakeIds })
    if (!res.ok) {
      errors.push(...res.errors.map((e) => `${fileRel}: ${e}`))
    }
    if (data?.id) {
      if (simIds.has(data.id)) {
        errors.push(`${fileRel}: duplicate sim.id "${data.id}"`)
      }
      simIds.add(data.id)
    }
    checkLocalizedStrings(data, fileRel, '', errors, allowlistEntries, matchedAllowlist)
  }

  // 5. Fail on stale allowlist entries
  allowlistEntries.forEach((entry, idx) => {
    if (!matchedAllowlist.has(idx)) {
      errors.push(
        `stale allowlist entry [${idx}] for ${entry?.file} [${entry?.path}]: "${entry?.text}" no longer matches any content`
      )
    }
  })

  return {
    ok: errors.length === 0,
    errors,
    counts: {
      sources: sourceCount,
      mistakes: mistakeItems.length,
      questions: questionItems.length,
      sims: simItems.length,
    },
  }
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)
if (isMain) {
  const result = auditContent()
  if (!result.ok) {
    console.error(`❌ Content audit failed with ${result.errors.length} error(s):`)
    for (const err of result.errors) {
      console.error(`  - ${err}`)
    }
    process.exit(1)
  }
  const { sources, mistakes, questions, sims } = result.counts
  console.log(`✅ Content audit passed (${sources} sources, ${mistakes} mistakes, ${questions} questions, ${sims} sims).`)
}
