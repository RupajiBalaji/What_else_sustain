import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { auditContent } from '../../../scripts/audit_content.mjs'
import { validateSimSpec } from '../../../src/content/_schema/index.js'
import {
  getMistakes,
  getMistake,
  loadQuestions,
  getSources,
  getSource,
  getSim,
  formatFigureDisplay,
} from '../../../src/content/index.js'
import { rankFindings } from '../../../src/core/ranking.js'
import { ROLES, AREAS } from '../../../src/content/_schema/index.js'

test('auditContent passes on the real M1 content catalog', () => {
  const res = auditContent()
  assert.equal(res.ok, true, `Content audit failed: ${res.errors.join('; ')}`)
  assert.equal(res.counts.mistakes, 10)
  assert.ok(res.counts.questions >= 16 && res.counts.questions <= 18)
  assert.ok(res.counts.sources >= 1)
})

test('content coverage: every mistake flagged by >=2 questions, every role >=8 questions, all 5 areas covered', async () => {
  const mistakes = getMistakes()
  const questions = await loadQuestions()

  // Area coverage
  const mistakeAreas = new Set(mistakes.map((m) => m.area))
  const questionAreas = new Set(questions.map((q) => q.area))
  for (const area of AREAS) {
    assert.ok(mistakeAreas.has(area), `Missing mistake area: ${area}`)
    assert.ok(questionAreas.has(area), `Missing question area: ${area}`)
  }

  // Every mistake flagged by >= 2 distinct questions
  for (const m of mistakes) {
    const flaggingQuestions = new Set()
    for (const q of questions) {
      for (const opt of q.options) {
        if (opt.flags.some((f) => f.mistakeId === m.id)) {
          flaggingQuestions.add(q.id)
        }
      }
    }
    assert.ok(
      flaggingQuestions.size >= 2,
      `Mistake "${m.id}" is flagged by only ${flaggingQuestions.size} question(s)`
    )
  }

  // Every role has >= 8 applicable questions
  for (const role of ROLES) {
    const roleQuestions = questions.filter((q) => q.roles.includes(role))
    assert.ok(
      roleQuestions.length >= 8,
      `Role "${role}" has only ${roleQuestions.length} questions (expected >= 8)`
    )
  }
})

test('content API helpers & formatFigureDisplay', () => {
  assert.equal(getSim('anything'), null)
  const burn = getMistake('farm_burning_crop_residue')
  assert.ok(burn)
  assert.equal(burn.simulation.tier, '3d')

  const src = getSource('npmcr-2021-review')
  assert.ok(src)
  assert.ok(getSources().length >= 5)

  assert.equal(formatFigureDisplay(null), null)
  const sourcedDisp = formatFigureDisplay(burn.whatHappens[0].figure, 'Nitrogen lost')
  assert.equal(sourcedDisp.basisLabel, 'sourced')
  assert.ok(sourcedDisp.valueText.includes('5.5'))
  assert.ok(sourcedDisp.sourceTitle.includes('NPMCR'))

  const estDisp = formatFigureDisplay({ range: [10, 20], unit: 'L', basis: 'game_estimate' }, 'Water')
  assert.equal(estDisp.basisLabel, 'game estimate')
  assert.equal(estDisp.valueText, '10–20 L')
})

test('end-to-end ranking with real catalog for homemaker, student, and farmer', async () => {
  const mistakes = getMistakes()
  const questions = await loadQuestions()

  // 1. Homemaker: answers food scraps + mixed waste + burning leaves; farm answer ignored by role filter
  const homemakerFindings = rankFindings(
    {
      q01_kitchen_peels: 'q01_opt_mixed',
      q10_home_bins: 'q10_opt_one',
      q14_harvest_straw: 'q14_opt_burn',
    },
    questions,
    mistakes,
    'homemaker'
  )
  assert.equal(homemakerFindings[0].mistakeId, 'waste_mixed_wet_dry')
  assert.equal(homemakerFindings[0].level, 'likely')
  assert.ok(!homemakerFindings.some((f) => f.mistakeId === 'farm_burning_crop_residue'))

  // 2. Student: buys plastic bottles & throws in general trash
  const studentFindings = rankFindings(
    {
      q04_travel_water: 'q04_opt_buy_bottle',
      q05_empty_bottles: 'q05_opt_trash',
    },
    questions,
    mistakes,
    'student'
  )
  assert.equal(studentFindings[0].mistakeId, 'plastic_single_use_bottles')
  assert.equal(studentFindings[0].level, 'likely')

  // 3. Farmer: burns straw -> farm_burning_crop_residue is top; homemaker kitchen items filtered out
  const farmerFindings = rankFindings(
    {
      q01_kitchen_peels: 'q01_opt_mixed',
      q14_harvest_straw: 'q14_opt_burn',
      q17_field_smoke_belief: 'q17_opt_matchstick',
    },
    questions,
    mistakes,
    'farmer'
  )
  assert.equal(farmerFindings[0].mistakeId, 'farm_burning_crop_residue')
  assert.equal(farmerFindings[0].level, 'likely')
  assert.ok(!farmerFindings.some((f) => f.mistakeId === 'kitchen_food_scraps_bin'))
})

test('all 9 non-farm mistakes have a valid qualitative sim spec in src/content/sims', () => {
  const __dirname = path.dirname(fileURLToPath(import.meta.url))
  const simsDir = path.resolve(__dirname, '../../../src/content/sims')
  const mistakes = getMistakes()
  const mistakeIds = new Set(mistakes.map((m) => m.id))
  const nonFarm = mistakes.filter((m) => m.id !== 'farm_burning_crop_residue')
  assert.equal(nonFarm.length, 9)

  for (const m of nonFarm) {
    const filePath = path.join(simsDir, `${m.id}.json`)
    assert.ok(fs.existsSync(filePath), `Missing sim spec for ${m.id}`)
    const spec = JSON.parse(fs.readFileSync(filePath, 'utf8'))
    const res = validateSimSpec(spec, { mistakeIds })
    assert.equal(res.ok, true, `Invalid sim spec ${m.id}: ${res.errors.join('; ')}`)
  }
})
