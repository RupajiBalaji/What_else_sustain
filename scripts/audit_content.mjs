#!/usr/bin/env node
/**
 * scripts/audit_content.mjs
 * Audits src/content/{sources.json,mistakes,questions,sims} against src/content/_schema.
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  validateSource,
  validateMistake,
  validateQuestion,
  validateSimSpec,
} from '../src/content/_schema/index.js'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const defaultRoot = path.resolve(__dirname, '..')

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

function checkTranslationHonesty(obj, objPath, errors) {
  if (obj === null || typeof obj !== 'object') return
  if (Array.isArray(obj)) {
    obj.forEach((el, idx) => checkTranslationHonesty(el, `${objPath}[${idx}]`, errors))
    return
  }
  if (typeof obj.en === 'string' && typeof obj.te === 'string' && typeof obj.hi === 'string') {
    const enTrim = obj.en.trim()
    const teSame = obj.te.trim() === enTrim
    const hiSame = obj.hi.trim() === enTrim
    if ((teSame || hiSame) && obj.needs_review !== true) {
      errors.push(`${objPath}: te/hi matches English text without needs_review: true`)
    }
  }
  for (const [k, v] of Object.entries(obj)) {
    if (k === 'en' || k === 'te' || k === 'hi' || k === 'needs_review') continue
    checkTranslationHonesty(v, `${objPath}.${k}`, errors)
  }
}

export function auditContent(rootDir = defaultRoot) {
  const contentDir = path.join(rootDir, 'src', 'content')
  const errors = []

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
    const res = validateMistake(data, { sourceIds })
    if (!res.ok) {
      errors.push(...res.errors.map((e) => `mistakes/${file}: ${e}`))
    }
    if (data?.id) {
      if (mistakeIds.has(data.id)) {
        errors.push(`mistakes/${file}: duplicate mistake.id "${data.id}"`)
      }
      mistakeIds.add(data.id)
    }
    checkTranslationHonesty(data, `mistakes/${file}`, errors)
  }

  // 3. Questions
  const questionItems = readJsonItems(path.join(contentDir, 'questions'))
  const questionIds = new Set()
  for (const { file, data } of questionItems) {
    const res = validateQuestion(data, { mistakeIds })
    if (!res.ok) {
      errors.push(...res.errors.map((e) => `questions/${file}: ${e}`))
    }
    if (data?.id) {
      if (questionIds.has(data.id)) {
        errors.push(`questions/${file}: duplicate question.id "${data.id}"`)
      }
      questionIds.add(data.id)
    }
    checkTranslationHonesty(data, `questions/${file}`, errors)
  }

  // 4. Sims
  const simItems = readJsonItems(path.join(contentDir, 'sims'))
  const simIds = new Set()
  for (const { file, data } of simItems) {
    const res = validateSimSpec(data, { sourceIds, mistakeIds })
    if (!res.ok) {
      errors.push(...res.errors.map((e) => `sims/${file}: ${e}`))
    }
    if (data?.id) {
      if (simIds.has(data.id)) {
        errors.push(`sims/${file}: duplicate sim.id "${data.id}"`)
      }
      simIds.add(data.id)
    }
    checkTranslationHonesty(data, `sims/${file}`, errors)
  }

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
