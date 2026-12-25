import test from 'node:test'
import assert from 'node:assert/strict'
import { getRoleRewards, recordSimPledge } from '../../src/app/rewards.js'
import { passportProgress, readFarm } from '../../src/app/passport.js'
import { safeStorage } from '../../src/utils/safeStorage.js'

const activities = ['a','b','c','d','e'].map(ref => ({simulation:{ref}}))
const key = 'wes_app_rewards_v1'

test('legacy duplicates, role isolation, replay and top rank', () => {
  safeStorage.setItem(key, JSON.stringify({student:{xp:60, pledgedIds:['a','a',null]}}))
  assert.equal(recordSimPledge('student','a').xp, 30)
  assert.equal(getRoleRewards('citizen').xp, 0)
  for (const item of activities) recordSimPledge('student', item.simulation.ref)
  const rewards = getRoleRewards('student')
  assert.equal(rewards.rank, 'Guardian')
  assert.equal(rewards.nextXp, undefined)
  assert.equal(rewards.achievements.length, 3)
  assert.equal(passportProgress(rewards, activities).next, undefined)
})

test('last choice per season counts and rewind removes the combined stamp', () => {
  const rewards = {pledgedIds:['a','b','c']}
  const history = ['burn','mulch','compost'].map(choiceKey => ({seasonIndex:1,choiceKey}))
  const progress = passportProgress(rewards, activities, {history, farmerXP:120})
  assert.equal(progress.next, activities[3])
  assert.equal(progress.clean, 1)
  assert.equal(progress.level, 2)
  assert.deepEqual(progress.stamps.at(-1), [4,4])
  assert.deepEqual(passportProgress(rewards, activities, {history:history.slice(0,1)}).stamps.at(-1), [3,4])
})

test('unreadable saves allow a fresh pledge', () => {
  safeStorage.setItem('wes_season_save', '{')
  safeStorage.setItem(key, 'null')
  assert.equal(passportProgress(getRoleRewards(), activities, readFarm()).xp, 0)
  assert.equal(recordSimPledge('citizen','b').xp, 30)
})
