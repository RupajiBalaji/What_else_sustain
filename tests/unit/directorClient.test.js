import { test } from 'node:test'
import assert from 'node:assert/strict'
import { fetchScenarioDirector, recentChoices, offlineScenario } from '../../src/services/directorClient.js'

test('only completed seasons and recognized choices inform the director', () => {
  const history = ['mulch', 'compost', 'private', 'burn', 'burn', 'mulch']
    .map((choiceKey, i) => ({ seasonIndex: i + 1, choiceKey }))
  const choices = recentChoices(history, 6)
  assert.deepEqual(choices, ['compost', 'burn', 'burn'])
  const input = { state: 'Punjab', language: 'te', playerHistorySummary: choices.join(',') }
  assert.equal(offlineScenario(input).featuredAlternatives[0], 'mulch')
  assert.equal(offlineScenario(input).localHint, 'hint_soil_moisture')
  assert.equal(offlineScenario({ state: 'Punjab' }).featuredAlternatives[0], 'happy_seeder')
})

test('server offline status is preserved, a retry can recover and distinct farms do not share results', async t => {
  const calls = []
  t.mock.method(globalThis, 'fetch', async (url, { body }) => {
    const input = JSON.parse(body)
    calls.push(input)
    const source = calls.length === 1 ? 'offline' : 'gemini'
    return { ok: true, json: async () => ({ ...offlineScenario(input), source }) }
  })
  const farm = { state: 'Punjab', language: 'en', acres: 5 }
  assert.equal((await fetchScenarioDirector(farm)).isOffline, true)
  const results = await Promise.all([farm, farm, { ...farm, acres: 7 }, { ...farm, language: 'hi' }]
    .map(fetchScenarioDirector))
  assert.ok(results.every(result => !result.isOffline))
  assert.equal(calls.length, 4)
  assert.equal(calls[2].acres, 7)
  assert.notEqual(results[0].data.introStory, results[3].data.introStory)
})

test('network failure retains localized guidance', async t => {
  t.mock.method(globalThis, 'fetch', async () => { throw new Error('offline') })
  const result = await fetchScenarioDirector({ language: 'te' })
  assert.equal(result.isOffline, true)
  assert.match(result.data.introStory, /[అ-హ]/)
})

test('local advisor and scenario agree on a new method for the farm', async () => {
  const { getOfflineAnswer } = await import('../../src/data/aiOfflineKnowledge.js')
  const farm = { state: 'Punjab', crop: 'wheat', acres: 5, choices: ['mulch'] }
  for (const [language, prompt] of [['en', 'next season'], ['te', 'వచ్చే సీజన్'], ['hi', 'अगले मौसम']]) {
    const scene = offlineScenario({ ...farm, language, playerHistorySummary: 'mulch' })
    assert.equal(scene.featuredAlternatives[0], 'compost')
    assert.ok(scene.introStory.endsWith(getOfflineAnswer(prompt, language, farm)))
  }
  assert.equal(offlineScenario({ state: 'Punjab', acres: 1 }).featuredAlternatives[0], 'mulch')
})
