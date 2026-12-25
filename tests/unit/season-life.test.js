import { test } from 'node:test'
import assert from 'node:assert/strict'
import { GAME_BALANCE } from '../../src/game3d/config/gameBalance.js'
import { drawDeck, openingDeck, seasonLife, respondToEvent, previewResponse, villageReaction } from '../../src/game3d/config/seasonLife.js'
import { lifeText } from '../../src/game3d/components/lifeText.js'
import { captureDecisionSnapshot, restoreDecisionSnapshot } from '../../src/game3d/state/rewindSnapshot.js'

const example = id => ({ ...GAME_BALANCE.INITIAL_STATE, eventDeck:[id], history:[{seasonIndex:1,choiceKey:'mulch'}] })

test('all five weather events occur once per deck and the first season teaches rain', () => {
  for (const deck of [openingDeck(() => .2), drawDeck(() => .75)]) {
    assert.equal(new Set(deck).size,5)
    const conditions = deck.map((id,i) => seasonLife({eventDeck:deck, seasonIndex:i+1}))
    assert.equal(new Set(conditions.map(c => c.sky)).size,5)
    for (const {event,sky,speedMs} of conditions) {
      assert.ok(speedMs > 0)
      for (const copy of Object.values(lifeText)) {
        assert.ok(copy.sky[sky])
        assert.equal(copy[event.visualCue].length,3)
      }
    }
  }
  assert.equal(seasonLife({eventDeck:openingDeck()}).sky,'rain')
})
test('event previews match applied changes and rewards cannot stack on repeated clicks or replay', () => {
  for (const event of GAME_BALANCE.EVENTS) {
    for (const key of ['optionA','optionB']) {
      const state = example(event.id)
      const snapshot = captureDecisionSnapshot({...state, history:[]})
      const preview = previewResponse(state,key)
      const updated = respondToEvent(state,key)
      assert.deepEqual(updated.history[0].response.changes,preview.changes)
      for (const [field,amount] of preview.changes) assert.equal(updated[field],state[field]+amount)
      assert.equal(state.history[0].response,undefined)
      assert.equal(respondToEvent(updated,'optionB'),updated)
      const restored = restoreDecisionSnapshot(updated,snapshot)
      assert.deepEqual(restored.history,[])
      assert.equal(restored.money,state.money)
      assert.equal(restoreDecisionSnapshot(updated,snapshot).soilHealth,state.soilHealth)
      assert.equal(respondToEvent(restored,key),restored)
      if (preview.cost) {
        const short = {...state,money:preview.cost-1}
        assert.equal(respondToEvent(short,key),short)
      }
    }
  }
})
test('villagers adapt to crop, budget, soil, weather and last season', () => {
  const state = example('event_unseasonal_rain')
  assert.equal(villageReaction(state,'bale_sell').line,'wet')
  assert.equal(villageReaction(state,'happy_seeder',{crop:'Wheat'}).line,'crop')
  assert.equal(villageReaction({...state,money:0},'mulch').line,'budget')
  assert.equal(villageReaction({...state,soilHealth:30},'compost').line,'soil')
  assert.equal(villageReaction({...state,history:[{choiceKey:'burn'}]},'burn').line,'repeat')
  assert.equal(villageReaction(example('event_wind_shift'),'burn').line,'wind')
})

test('village dialogue is one localized message and money changes match the ledger', () => {
  const state = example('event_unseasonal_rain')
  const { line } = villageReaction(state, 'mulch')
  for (const copy of Object.values(lifeText)) assert.equal(typeof copy[line], 'string')
  const paid = example('event_inspector_visit')
  paid.history[0].netSeasonBalance = 500
  const next = respondToEvent(paid, 'optionB')
  assert.equal(next.history[0].netSeasonBalance,100)
  assert.equal(next.money,paid.money - 400)
})
