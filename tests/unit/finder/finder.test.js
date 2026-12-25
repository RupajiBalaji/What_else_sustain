import { landingActivity } from '../../../src/components/intro/landingConfig.js'
import test from 'node:test'
import assert from 'node:assert/strict'
import { FINDER_STRINGS } from '../../../src/modules/finder/strings.js'
import {
  getQuestionsForRole,
  getSelectedOptionLabels,
  renderTextWithFigure,
  isMistakePlayable,
} from '../../../src/modules/finder/helpers.js'
import { getMistake, loadQuestions, getMistakes, loadSim } from '../../../src/content/index.js'

test('finder strings: en, te, hi have 100% key parity', () => {
  const enKeys = Object.keys(FINDER_STRINGS.en).sort()
  const teKeys = Object.keys(FINDER_STRINGS.te).sort()
  const hiKeys = Object.keys(FINDER_STRINGS.hi).sort()
  assert.deepEqual(teKeys, enKeys)
  assert.deepEqual(hiKeys, enKeys)
  for (const lang of ['en', 'te', 'hi']) {
    for (const key of enKeys) {
      assert.ok(FINDER_STRINGS[lang][key].trim().length > 0, `Empty key ${lang}.${key}`)
    }
  }
})

test('getQuestionsForRole: filters by role and orders by recommendedArea', async () => {
  const allQuestions = await loadQuestions()
  const farmerQs = getQuestionsForRole('farmer', allQuestions)
  assert.ok(farmerQs.length >= 8)
  assert.equal(farmerQs[0].area, 'farm')

  const homemakerQs = getQuestionsForRole('homemaker', allQuestions)
  assert.ok(homemakerQs.length >= 8)
  assert.equal(homemakerQs[0].area, 'kitchen')
  assert.ok(!homemakerQs.some((q) => q.area === 'farm'))
})

test('getSelectedOptionLabels: returns chosen option labels for becauseQuestionIds', async () => {
  const qs = await loadQuestions()
  const labels = getSelectedOptionLabels(['q01_kitchen_peels'], { q01_kitchen_peels: 'q01_opt_mixed' }, qs, 'en')
  assert.deepEqual(labels, ['Into the same bin as wrappers and dust'])
})

test('renderTextWithFigure: formats {{fig}} with sourced/game_estimate/null basis', () => {
  const burn = getMistake('farm_burning_crop_residue')
  const sourced = renderTextWithFigure(burn.whatHappens[0].text, burn.whatHappens[0].figure, 'en')
  assert.ok(sourced.text.includes('5.5 kg N / tonne burnt straw'))
  assert.ok(sourced.basisText.includes('NPMCR'))

  const est = renderTextWithFigure({ en: 'Est {{fig}}' }, { value: 12, unit: 'kg', basis: 'game_estimate' }, 'en')
  assert.equal(est.text, 'Est 12 kg')
  assert.equal(est.basisText, 'game estimate')

  const none = renderTextWithFigure({ en: 'Plain text' }, null, 'en')
  assert.equal(none.text, 'Plain text')
  assert.equal(none.basisText, null)
})

test('isMistakePlayable: true only for 3d or mini with existing sim', async () => {
  assert.equal(isMistakePlayable(getMistake('farm_burning_crop_residue')), true)
  assert.equal(getMistakes().length, 10)
  for (const m of getMistakes()) {
    assert.equal(isMistakePlayable(m), true, m.id)
    assert.equal(landingActivity(m).available, true, m.id)
    if (m.simulation.tier === 'mini') assert.equal((await loadSim(m.simulation.ref)).mistakeId, m.id)
  }
  for (const ref of ['missing_sim', 'constructor', '__proto__']) {
    const missing = { simulation: { tier: 'mini', ref } }
    assert.equal(landingActivity(missing).available, false)
    assert.equal(landingActivity(missing).launchTarget, null)
    assert.equal(isMistakePlayable(missing), false)
    assert.equal(await loadSim(ref), null)
  }
  assert.equal(isMistakePlayable({simulation:{tier:'card', ref:'kitchen_food_scraps_bin'}}), false)
  assert.equal(isMistakePlayable({ simulation: { tier: 'mini', ref: 'missing_sim' } }), false)
})
