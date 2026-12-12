import test from 'node:test'
import assert from 'node:assert/strict'
import {
  validateSource,
  validateFigure,
  validateMistake,
  validateQuestion,
  validateSimSpec,
} from '../../../src/content/_schema/index.js'
import { auditContent } from '../../../scripts/audit_content.mjs'

const l10n = (en, te, hi) => ({ en, te, hi })

const validSource = {
  id: 'icar-2023',
  title: 'Crop Residue Management Guidelines',
  publisher: 'ICAR',
  year: 2023,
  url: 'https://icar.org.in/guidelines',
  note: 'Official handbook',
}

const sourceIds = new Set(['icar-2023'])

const validMistake = {
  id: 'burn_straw',
  area: 'farm',
  roles: ['farmer'],
  title: l10n('Burning crop residue', 'పంట అవశేషాలను కాల్చడం', 'फसल अवशेष जलाना'),
  summary: l10n('Smoke harms lungs and soil.', 'పొగ ఊపిరితిత్తులకు హాని చేస్తుంది.', 'धुआं फेफड़ों को नुकसान पहुंचाता है।'),
  whatHappens: [
    {
      text: l10n('Releases particulate smoke', 'పొగ కణాలు విడుదలవుతాయి', 'धुएं के कण निकलते हैं'),
      figure: { range: [120, 250], unit: 'ug/m3', basis: 'game_estimate' },
    },
  ],
  alternatives: [
    {
      id: 'happy_seeder',
      title: l10n('Happy Seeder', 'హ్యాపీ సీడర్', 'हैप्पी सीडर'),
      effort: 'medium',
      cost: { value: 1800, unit: 'INR/acre', basis: 'sourced', sourceId: 'icar-2023' },
      note: l10n('Direct sowing without burning', 'కాల్చకుండా నేరుగా విత్తడం', 'बिना जलाए सीधी बुवाई'),
    },
  ],
  simulation: { tier: '3d', ref: 'farm_burn' },
  sdg: [3, 13, 15],
  editorialPriority: 1,
  status: 'reviewed',
  reviewedBy: 'editorial_lead',
  reviewedAt: '2026-12-08',
}

const mistakeIds = new Set(['burn_straw'])

const validQuestion = {
  id: 'q_harvest_straw',
  area: 'farm',
  roles: ['farmer'],
  text: l10n('How do you clear paddy straw?', 'వరి గడ్డిని ఎలా తొలగిస్తారు?', 'धान की पराली कैसे हटाते हैं?'),
  multi: false,
  options: [
    {
      id: 'opt_burn',
      label: l10n('Burn in field', 'పొలంలో కాల్చడం', 'खेत में जलाना'),
      flags: [{ mistakeId: 'burn_straw', strength: 'likely' }],
    },
  ],
}

const validSimSpec = {
  id: 'sim_idle_tap',
  mistakeId: 'burn_straw',
  scene: {
    preset: 'yard_street',
    before: l10n('Dry straw sits in the field', 'పొలంలో ఎండు గడ్డి ఉంది', 'खेत में सूखी पराली है'),
    after: l10n('Smoke drifts across the yard', 'పొగ వ్యాపిస్తుంది', 'धुआं फैलता है'),
  },
  pledge: l10n('I will avoid burning waste', 'నేను చెత్త కాల్చను', 'मैं कचरा नहीं जलाऊंगा'),
  meters: [
    {
      id: 'air_quality',
      label: l10n('Air quality', 'గాలి నాణ్యత', 'वायु गुणवत्ता'),
      basis: 'game_estimate',
    },
  ],
  choices: [
    {
      id: 'c_burn',
      kind: 'mistake',
      label: l10n('Burn the pile', 'కుప్పను కాల్చండి', 'ढेर जलाएं'),
      steps: [{ atMs: 0, effect: 'smoke_rise', caption: l10n('Smoke rises', 'పొగ లేస్తుంది', 'धुआं उठता है') }],
      outcome: {
        summary: l10n('Air turns smoky', 'గాలి పొగమయమవుతుంది', 'हवा धुएं से भर जाती है'),
        meterEffects: [{ meterId: 'air_quality', level: 'much_worse' }],
      },
    },
    {
      id: 'c_compost',
      kind: 'alternative',
      effort: 'low',
      cost: 'low',
      label: l10n('Compost the pile', 'కంపోస్ట్ చేయండి', 'खाद बनाएं'),
      steps: [{ atMs: 0, effect: 'compost_heap', caption: l10n('Breaks down safely', 'సురక్షితంగా కుళ్ళిపోతుంది', 'सुरक्षित रूप से गलता है') }],
      outcome: {
        summary: l10n('Air stays clear', 'గాలి శుభ్రంగా ఉంటుంది', 'हवा साफ रहती है'),
        meterEffects: [{ meterId: 'air_quality', level: 'better' }],
      },
    },
    {
      id: 'c_mulch',
      kind: 'alternative',
      effort: 'medium',
      cost: 'low',
      label: l10n('Mulch on soil', 'మల్చింగ్ చేయండి', 'मिट्टी पर मल्च करें'),
      steps: [{ atMs: 0, effect: 'sprout', caption: l10n('Soil stays moist', 'నేల తేమగా ఉంటుంది', 'मिट्टी नम रहती है') }],
      outcome: {
        summary: l10n('Soil stays healthy', 'నేల ఆరోగ్యంగా ఉంటుంది', 'मिट्टी स्वस्थ रहती है'),
        meterEffects: [{ meterId: 'air_quality', level: 'much_better' }],
      },
    },
  ],
}

test('validateSource: accepts valid source and empty url with founder note; rejects invalid fields', () => {
  assert.equal(validateSource(validSource).ok, true)
  assert.equal(
    validateSource({ ...validSource, url: '', note: 'URL to be confirmed by the founder' }).ok,
    true
  )
  assert.equal(validateSource({ ...validSource, url: '', note: 'Other note' }).ok, false)
  const bad = validateSource({ ...validSource, year: 1800, url: 'not-a-url', id: '' })
  assert.equal(bad.ok, false)
  assert.ok(bad.errors.some((e) => e.includes('source.id')))
  assert.ok(bad.errors.some((e) => e.includes('source.year')))
  assert.ok(bad.errors.some((e) => e.includes('source.url')))
})

test('validateFigure: enforces null, sourced+sourceId, game_estimate, and value/range rules', () => {
  assert.equal(validateFigure(null).ok, true)
  assert.equal(validateFigure({ value: 10, unit: 'L', basis: 'game_estimate' }).ok, true)
  assert.equal(validateFigure({ range: [1, 5], unit: 'kg', basis: 'sourced', sourceId: 'icar-2023' }, { sourceIds }).ok, true)

  const missingSourceId = validateFigure({ value: 5, unit: 'kg', basis: 'sourced' }, { sourceIds })
  assert.equal(missingSourceId.ok, false)
  assert.ok(missingSourceId.errors.some((e) => e.includes('sourceId')))

  const unknownSourceId = validateFigure({ value: 5, unit: 'kg', basis: 'sourced', sourceId: 'nope' }, { sourceIds })
  assert.equal(unknownSourceId.ok, false)

  const bothValAndRange = validateFigure({ value: 1, range: [1, 2], unit: 'kg', basis: 'game_estimate' })
  assert.equal(bothValAndRange.ok, false)

  const badRange = validateFigure({ range: [10, 2], unit: 'kg', basis: 'game_estimate' })
  assert.equal(badRange.ok, false)
})

test('validateMistake: accepts valid mistake and catches rule violations', () => {
  assert.equal(validateMistake(validMistake, { sourceIds }).ok, true)

  const badArea = validateMistake({ ...validMistake, area: 'unknown' }, { sourceIds })
  assert.equal(badArea.ok, false)

  const badSourcedCost = validateMistake({
    ...validMistake,
    alternatives: [{ ...validMistake.alternatives[0], cost: { value: 100, unit: 'INR', basis: 'sourced' } }],
  }, { sourceIds })
  assert.equal(badSourcedCost.ok, false)

  const badSdg = validateMistake({ ...validMistake, sdg: [99] }, { sourceIds })
  assert.equal(badSdg.ok, false)

  const unreviewedMissing = validateMistake({ ...validMistake, reviewedBy: '', reviewedAt: '' }, { sourceIds })
  assert.equal(unreviewedMissing.ok, false)
  assert.ok(unreviewedMissing.errors.some((e) => e.includes('reviewedBy')))
  assert.ok(unreviewedMissing.errors.some((e) => e.includes('reviewedAt')))
})

test('validateQuestion: accepts valid question and rejects bad mistakeId/multi/strength', () => {
  assert.equal(validateQuestion(validQuestion, { mistakeIds }).ok, true)

  const badRef = validateQuestion({
    ...validQuestion,
    options: [{ ...validQuestion.options[0], flags: [{ mistakeId: 'missing_id', strength: 'likely' }] }],
  }, { mistakeIds })
  assert.equal(badRef.ok, false)

  const badMulti = validateQuestion({ ...validQuestion, multi: 'yes' }, { mistakeIds })
  assert.equal(badMulti.ok, false)
})

test('validateSimSpec: accepts valid qualitative spec and rejects numeric meters, unknown effects/presets/levels, or bad meterId', () => {
  assert.equal(validateSimSpec(validSimSpec, { sourceIds, mistakeIds }).ok, true)

  const badNumericMeter = validateSimSpec({
    ...validSimSpec,
    meters: [{ ...validSimSpec.meters[0], min: 0, max: 100 }],
  }, { sourceIds, mistakeIds })
  assert.equal(badNumericMeter.ok, false)

  const badPreset = validateSimSpec({
    ...validSimSpec,
    scene: { ...validSimSpec.scene, preset: 'mars_base' },
  }, { sourceIds, mistakeIds })
  assert.equal(badPreset.ok, false)

  const badEffect = validateSimSpec({
    ...validSimSpec,
    choices: [
      { ...validSimSpec.choices[0], steps: [{ atMs: 0, effect: 'ignite_nuke', caption: l10n('Boom', 'బూమ్', 'धमाका') }] },
      validSimSpec.choices[1],
      validSimSpec.choices[2],
    ],
  }, { sourceIds, mistakeIds })
  assert.equal(badEffect.ok, false)

  const badLevel = validateSimSpec({
    ...validSimSpec,
    choices: [
      {
        ...validSimSpec.choices[0],
        outcome: { summary: l10n('Bad', 'చెడు', 'बुरा'), meterEffects: [{ meterId: 'air_quality', level: 'extreme_99' }] },
      },
      validSimSpec.choices[1],
      validSimSpec.choices[2],
    ],
  }, { sourceIds, mistakeIds })
  assert.equal(badLevel.ok, false)

  const badMeterRef = validateSimSpec({
    ...validSimSpec,
    choices: [
      {
        ...validSimSpec.choices[0],
        outcome: { summary: l10n('Bad', 'చెడు', 'बुरा'), meterEffects: [{ meterId: 'unknown_meter', level: 'worse' }] },
      },
      validSimSpec.choices[1],
      validSimSpec.choices[2],
    ],
  }, { sourceIds, mistakeIds })
  assert.equal(badMeterRef.ok, false)
})

test('auditContent: passes cleanly on empty content folders', () => {
  const res = auditContent()
  assert.equal(res.ok, true)
  assert.deepEqual(res.errors, [])
})
