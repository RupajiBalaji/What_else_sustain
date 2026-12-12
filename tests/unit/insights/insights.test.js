import test from 'node:test'
import assert from 'node:assert/strict'
import { summarizeMistakeEvents } from '../../../src/modules/insights/summarize.js'
import { getRoleRewards, recordSimPledge } from '../../../src/app/rewards.js'

function mockStorage() {
  const map = new Map()
  globalThis.localStorage = {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: (k) => map.delete(k),
    clear: () => map.clear(),
  }
}

test('summarizeMistakeEvents: returns empty array for empty or null input', () => {
  assert.deepEqual(summarizeMistakeEvents(null), [])
  assert.deepEqual(summarizeMistakeEvents({}), [])
})

test('summarizeMistakeEvents: aggregates sim_* events per mistake sorted by started desc', () => {
  const rows = summarizeMistakeEvents({
    power_standby: { sim_started: 2, sim_choice: 2, sim_pledge: 1 },
    plastic_single_use_bottles: { sim_started: 5, sim_choice: 7, sim_whatelse: 3, sim_compare: 2, sim_pledge: 4 },
  })
  assert.equal(rows.length, 2)
  assert.equal(rows[0].mistakeId, 'plastic_single_use_bottles')
  assert.equal(rows[0].started, 5)
  assert.equal(rows[0].choices, 7)
  assert.equal(rows[0].whatElse, 3)
  assert.equal(rows[0].compared, 2)
  assert.equal(rows[0].pledged, 4)
})

test('C6 rewards: repeated pledge on the same sim is not counted twice', () => {
  mockStorage()
  const r1 = recordSimPledge('citizen', 'plastic_single_use_bottles')
  assert.equal(r1.xp, 30)
  assert.deepEqual(r1.pledgedIds, ['plastic_single_use_bottles'])
  assert.ok(r1.achievements.includes('first_pledge'))

  // Repeated pledge on the same sim must NOT add XP or duplicate pledge
  const r2 = recordSimPledge('citizen', 'plastic_single_use_bottles')
  assert.equal(r2.xp, 30)
  assert.deepEqual(r2.pledgedIds, ['plastic_single_use_bottles'])
  assert.equal(getRoleRewards('citizen').xp, 30)

  // Distinct pledges advance rank
  recordSimPledge('citizen', 'power_standby')
  const r3 = recordSimPledge('citizen', 'water_running_taps')
  assert.equal(r3.xp, 90)
  assert.equal(r3.rank, 'Steward')
  assert.ok(r3.achievements.includes('three_pledges'))
})
