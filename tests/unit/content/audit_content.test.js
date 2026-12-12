import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { auditContent } from '../../../scripts/audit_content.mjs'
import { FIGURE_PLACEHOLDER_TOKEN } from '../../../src/content/_schema/index.js'

const l10n = (en, te, hi) => ({ en, te, hi })

function makeFixture({
  summary = l10n('Smoke harms lungs.', 'పొగ ఊపిరితిత్తులకు హాని చేస్తుంది.', 'धुआं फेफड़ों को नुकसान पहुंचाता है।'),
  whatHappensText = l10n(`Smoke rises by ${FIGURE_PLACEHOLDER_TOKEN}`, `పొగ ${FIGURE_PLACEHOLDER_TOKEN}`, `धुआं ${FIGURE_PLACEHOLDER_TOKEN}`),
  whatHappensFigure = { value: 120, unit: 'ug/m3', basis: 'game_estimate' },
  altNote = l10n('Direct sowing without burning', 'కాల్చకుండా నేరుగా విత్తడం', 'बिना जलाए सीधी बुवाई'),
  optLabel = l10n('Burn in field', 'పొలంలో కాల్చడం', 'खेत में जलाना'),
  allowlist = [],
} = {}) {
  const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'wes-audit-'))
  const contentDir = path.join(tmpRoot, 'src', 'content')
  fs.mkdirSync(path.join(contentDir, '_schema'), { recursive: true })
  fs.mkdirSync(path.join(contentDir, 'mistakes'), { recursive: true })
  fs.mkdirSync(path.join(contentDir, 'questions'), { recursive: true })
  fs.mkdirSync(path.join(contentDir, 'sims'), { recursive: true })

  fs.writeFileSync(path.join(contentDir, '_schema', 'prose-number-allowlist.json'), JSON.stringify(allowlist, null, 2))
  fs.writeFileSync(
    path.join(contentDir, 'sources.json'),
    JSON.stringify([
      {
        id: 'icar-2023',
        title: 'Guidelines',
        publisher: 'ICAR',
        year: 2023,
        url: 'https://icar.org.in/g',
        note: 'Official',
      },
    ]),
  )

  fs.writeFileSync(
    path.join(contentDir, 'mistakes', 'burn.json'),
    JSON.stringify({
      id: 'burn_straw',
      area: 'farm',
      roles: ['farmer'],
      title: l10n('Burning crop residue', 'పంట అవశేషాలను కాల్చడం', 'फसल अवशेष जलाना'),
      summary,
      whatHappens: [{ text: whatHappensText, figure: whatHappensFigure }],
      alternatives: [
        {
          id: 'happy_seeder',
          title: l10n('Happy Seeder', 'హ్యాపీ సీడర్', 'हैप्पी सीडर'),
          effort: 'medium',
          cost: { value: 1800, unit: 'INR/acre', basis: 'sourced', sourceId: 'icar-2023' },
          note: altNote,
        },
      ],
      simulation: { tier: '3d', ref: 'farm_burn' },
      sdg: [3, 13],
      editorialPriority: 1,
      status: 'reviewed',
      reviewedBy: 'tester',
      reviewedAt: '2026-12-08',
    }),
  )

  fs.writeFileSync(
    path.join(contentDir, 'questions', 'q_straw.json'),
    JSON.stringify({
      id: 'q_straw',
      area: 'farm',
      roles: ['farmer'],
      text: l10n('How do you clear straw?', 'గడ్డిని ఎలా తొలగిస్తారు?', 'पराली कैसे हटाते हैं?'),
      multi: false,
      options: [
        {
          id: 'opt_burn',
          label: optLabel,
          flags: [{ mistakeId: 'burn_straw', strength: 'likely' }],
        },
      ],
    }),
  )

  return tmpRoot
}

function runWithFixture(opts) {
  const tmpRoot = makeFixture(opts)
  try {
    return auditContent(tmpRoot)
  } finally {
    fs.rmSync(tmpRoot, { recursive: true, force: true })
  }
}

test('auditContent POSITIVE: passes with {{fig}} + matching figure and text with no numbers', () => {
  const res = runWithFixture()
  assert.equal(res.ok, true, `Expected pass, got: ${res.errors.join('; ')}`)
})

test('auditContent POSITIVE: passes with matching allowlisted numeral', () => {
  const summary = l10n('Covered under PM Kisan 2 scheme', 'పీఎం కిసాన్ పథకం', 'पीएम किसान योजना')
  const res = runWithFixture({
    summary,
    allowlist: [
      {
        file: 'mistakes/burn.json',
        path: 'summary.en',
        text: 'Covered under PM Kisan 2 scheme',
        reason: 'Scheme name',
      },
    ],
  })
  assert.equal(res.ok, true, `Expected allowlisted numeral to pass, got: ${res.errors.join('; ')}`)
})

test('auditContent NEGATIVE: fails when {{fig}} appears without a figure', () => {
  const res = runWithFixture({
    whatHappensText: l10n(`Smoke rises by ${FIGURE_PLACEHOLDER_TOKEN}`, `పొగ ${FIGURE_PLACEHOLDER_TOKEN}`, `धुआं ${FIGURE_PLACEHOLDER_TOKEN}`),
    whatHappensFigure: null,
  })
  assert.equal(res.ok, false)
  assert.ok(res.errors.some((e) => e.includes(FIGURE_PLACEHOLDER_TOKEN)))
})

test('auditContent NEGATIVE: fails on "70%", Devanagari "७०", Telugu "౭౦", "Rs 500", rupee sign, and "50 percent"', () => {
  const cases = [
    { label: '70%', opts: { summary: l10n('Burning plastic increases pollution by 70%', 'పొగ హాని చేస్తుంది', 'धुआं नुकसान करता है') } },
    { label: 'Devanagari ७०', opts: { summary: l10n('Smoke harms lungs', 'పొగ హాని చేస్తుంది', 'प्रदूषण ७० बढ़ता है') } },
    { label: 'Telugu ౭౦', opts: { summary: l10n('Smoke harms lungs', 'కాలుష్యం ౭౦ పెరుగుతుంది', 'धुआं नुकसान करता है') } },
    { label: 'Fullwidth ７０', opts: { summary: l10n('Smoke ７０ harms lungs', 'పొగ హాని చేస్తుంది', 'धुआं नुकसान करता है') } },
    { label: 'Arabic-Indic ٧٠', opts: { summary: l10n('Smoke ٧٠ harms lungs', 'పొగ హాని చేస్తుంది', 'धुआं नुकसान करता है') } },
    { label: 'English word seventy', opts: { summary: l10n('Smoke rises seventy times', 'పొగ హాని చేస్తుంది', 'धुआं नुकसान करता है') } },
    { label: 'English word a crore', opts: { summary: l10n('Affects a crore people', 'పొగ హాని చేస్తుంది', 'धुआं नुकसान करता है') } },
    { label: 'Rs 500', opts: { summary: l10n('Costs Rs 500 extra', 'అదనపు ఖర్చు', 'अतिरिक्त खर्च') } },
    { label: 'rupee sign ₹', opts: { summary: l10n('Costs ₹ extra', 'అదనపు ఖర్చు', 'अतिरिक्त खर्च') } },
    { label: '50 percent', opts: { summary: l10n('Drops by 50 percent', 'తగ్గుతుంది', 'कम होता है') } },
    { label: 'per cent', opts: { summary: l10n('Drops by fifty per cent', 'తగ్గుతుంది', 'कम होता है') } },
  ]

  for (const c of cases) {
    const res = runWithFixture(c.opts)
    assert.equal(res.ok, false, `Expected failure for ${c.label}`)
    assert.ok(res.errors.some((e) => e.includes('mistakes/burn.json') && e.includes('summary.')), `Error must name file and path for ${c.label}`)
  }
})

test('auditContent NEGATIVE: fails when {{fig}} token is missing in te', () => {
  const res = runWithFixture({
    whatHappensText: l10n(`Smoke rises by ${FIGURE_PLACEHOLDER_TOKEN}`, 'పొగ పెరుగుతుంది', `धुआं ${FIGURE_PLACEHOLDER_TOKEN}`),
    whatHappensFigure: { value: 120, unit: 'ug/m3', basis: 'game_estimate' },
  })
  assert.equal(res.ok, false)
  assert.ok(res.errors.some((e) => e.includes('must match across en')))
})

test('auditContent NEGATIVE: fails on digit in question option label and digit in alternative note', () => {
  const resQ = runWithFixture({
    optLabel: l10n('Burn 3 times', 'పొలంలో కాల్చడం', 'खेत में जलाना'),
  })
  assert.equal(resQ.ok, false)
  assert.ok(resQ.errors.some((e) => e.includes('questions/q_straw.json') && e.includes('options[0].label.en') && e.includes('Burn 3 times')))

  const resAlt = runWithFixture({
    altNote: l10n('Saves 2 days', 'కాల్చకుండా విత్తడం', 'बिना जलाए बुवाई'),
  })
  assert.equal(resAlt.ok, false)
  assert.ok(resAlt.errors.some((e) => e.includes('mistakes/burn.json') && e.includes('alternatives[0].note.en') && e.includes('Saves 2 days')))
})

test('auditContent NEGATIVE: fails on stale allowlist entry', () => {
  const res = runWithFixture({
    allowlist: [
      {
        file: 'mistakes/burn.json',
        path: 'summary.en',
        text: 'Nonexistent 99 text',
        reason: 'Old scheme',
      },
    ],
  })
  assert.equal(res.ok, false)
  assert.ok(res.errors.some((e) => e.includes('stale allowlist entry')))
})

test('auditContent R13 ITEM 4: rejects English number words two..ten while allowing "one"', () => {
  const passRes = runWithFixture({
    summary: l10n('This is one of the common habits', 'పొగ హాని చేస్తుంది', 'धुआं नुकसान करता है'),
  })
  assert.equal(passRes.ok, true, `Expected "one" to pass, got: ${passRes.errors.join('; ')}`)

  for (const word of ['two', 'five', 'ten']) {
    const failRes = runWithFixture({
      summary: l10n(`Smoke rises ${word} times`, 'పొగ హాని చేస్తుంది', 'धुआं नुकसान करता है'),
    })
    assert.equal(failRes.ok, false, `Expected failure for "${word}"`)
    assert.ok(failRes.errors.some((e) => e.includes('English number word')))
  }
})
