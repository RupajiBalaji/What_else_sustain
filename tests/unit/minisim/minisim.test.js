import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { minisimReducer, createInitialState } from '../../../src/modules/minisim/reducer.js'
import { MINISIM_STRINGS } from '../../../src/modules/minisim/strings.js'
import { SIM_ART } from '../../../src/modules/minisim/simArt.js'
import { validateSimSpec } from '../../../src/content/_schema/index.js'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const rootDir = path.resolve(__dirname, '../../..')

test('minisimReducer: situation -> playing -> outcome -> what_else -> compare -> pledge and rewind', () => {
  let state = createInitialState()
  assert.equal(state.phase, 'situation')

  state = minisimReducer(state, { type: 'START_CHOICE', choiceId: 'c_bad', kind: 'mistake', reducedMotion: false })
  assert.equal(state.phase, 'playing')
  assert.equal(state.lastMistakeId, 'c_bad')
  assert.deepEqual(state.triedChoiceIds, ['c_bad'])

  state = minisimReducer(state, { type: 'SKIP_PLAYING' })
  assert.equal(state.phase, 'outcome')

  // Cannot compare until an alternative is also tried
  const noCompare = minisimReducer(state, { type: 'OPEN_COMPARE' })
  assert.equal(noCompare.phase, 'outcome')

  state = minisimReducer(state, { type: 'OPEN_WHAT_ELSE' })
  assert.equal(state.phase, 'what_else')

  state = minisimReducer(state, { type: 'START_CHOICE', choiceId: 'c_alt', kind: 'alternative', reducedMotion: true })
  assert.equal(state.phase, 'outcome')
  assert.equal(state.lastAlternativeId, 'c_alt')

  state = minisimReducer(state, { type: 'OPEN_COMPARE' })
  assert.equal(state.phase, 'compare')

  state = minisimReducer(state, { type: 'TAKE_PLEDGE', choiceId: 'c_alt' })
  assert.equal(state.phase, 'pledge')
  assert.equal(state.pledgedChoiceId, 'c_alt')

  state = minisimReducer(state, { type: 'REWIND' })
  assert.equal(state.phase, 'situation')
  assert.equal(state.selectedChoiceId, null)
  assert.equal(state.pledgedChoiceId, null)
})

test('MINISIM_STRINGS: en, te, hi key parity and zero numbers/currency', () => {
  const flattenKeys = (obj, prefix = '') => {
    const out = []
    for (const [k, v] of Object.entries(obj)) {
      if (k === 'needs_review') continue
      const p = prefix ? `${prefix}.${k}` : k
      if (v && typeof v === 'object') out.push(...flattenKeys(v, p))
      else out.push([p, String(v)])
    }
    return out
  }

  const enEntries = flattenKeys(MINISIM_STRINGS.en)
  const enKeys = enEntries.map(([k]) => k).sort()
  for (const lang of ['te', 'hi']) {
    const entries = flattenKeys(MINISIM_STRINGS[lang])
    assert.deepEqual(entries.map(([k]) => k).sort(), enKeys, `${lang} keys must match en`)
    assert.equal(MINISIM_STRINGS[lang].needs_review, true)
  }

  for (const lang of ['en', 'te', 'hi']) {
    for (const [k, val] of flattenKeys(MINISIM_STRINGS[lang])) {
      assert.equal(/\d|%|\u20B9/.test(val), false, `Forbidden digit/symbol in ${lang}.${k}: ${val}`)
    }
  }
})

test('reference sim plastic_single_use_bottles.json passes validateSimSpec', () => {
  const sim = JSON.parse(fs.readFileSync(path.join(rootDir, 'src/content/sims/plastic_single_use_bottles.json'), 'utf8'))
  const mistakeIds = new Set(['plastic_single_use_bottles'])
  const res = validateSimSpec(sim, { mistakeIds })
  assert.equal(res.ok, true, `Expected valid sim, got: ${res.errors.join('; ')}`)
})

test('C4 sim-art: every sim has non-empty before and after scenes, reducedMotion skips playing, and zero digits/%', () => {
  const simsDir = path.join(rootDir, 'src/content/sims')
  const simFiles = fs.readdirSync(simsDir).filter((f) => f.endsWith('.json')).sort()
  assert.equal(simFiles.length, 9)

  for (const file of simFiles) {
    const spec = JSON.parse(fs.readFileSync(path.join(simsDir, file), 'utf8'))
    const art = SIM_ART[spec.id]
    assert.ok(art, `Missing SIM_ART entry for ${spec.id}`)
    assert.ok(Array.isArray(art.before) && art.before.length >= 5, `${spec.id} must have >=5 before shapes`)
    assert.ok(Array.isArray(art.afterHarmful) && art.afterHarmful.length >= 5, `${spec.id} must have >=5 afterHarmful shapes`)
    assert.ok(Array.isArray(art.afterAlt) && art.afterAlt.length >= 5, `${spec.id} must have >=5 afterAlt shapes`)

    const rawText = JSON.stringify(spec)
    assert.equal(/\d|%|\u20B9/.test(rawText.replace(/"atMs":\s*\d+/g, '')), false, `No digits/% allowed in ${file}`)
  }

  // Reduced-motion path jumps straight to static outcome without playing phase
  const rmState = minisimReducer(createInitialState(), {
    type: 'START_CHOICE',
    choiceId: 'c_bad',
    kind: 'mistake',
    reducedMotion: true,
  })
  assert.equal(rmState.phase, 'outcome')
})
