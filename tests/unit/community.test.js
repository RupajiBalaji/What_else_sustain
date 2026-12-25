import test from 'node:test'
import assert from 'node:assert/strict'
import { challengeDay, getChallenge, recordSimPledge } from '../../src/app/rewards.js'

test('IST midnight, weekly rollover, replay and permanent streak badge', () => {
  const monday = challengeDay(Date.parse('2026-12-27T18:30:00Z'))
  assert.equal(challengeDay(Date.parse('2026-12-27T18:29:59Z')), monday - 1)
  for (const day of [monday - 2, monday - 1, monday, monday]) {
    assert.equal(recordSimPledge('student','water_running_taps',day).xp,30)
  }
  assert.equal(getChallenge('student',monday).streak,3)
  assert.equal(getChallenge('citizen',monday).streak,0)
  assert.equal(getChallenge('student',monday+2).streak,0)
  recordSimPledge('student','water_running_taps',monday+2)
  assert.equal(getChallenge('student',monday+2).best,3)
  assert.equal(getChallenge('student',monday+2).streak,1)
  assert.deepEqual(getChallenge('student',monday+2).weekly,['water_running_taps'])
  assert.deepEqual(getChallenge('student',monday+7).weekly,[])
})
