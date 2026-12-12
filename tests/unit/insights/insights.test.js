import test from 'node:test'
import assert from 'node:assert/strict'
import { summarizeMistakeEvents } from '../../../src/modules/insights/summarize.js'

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
