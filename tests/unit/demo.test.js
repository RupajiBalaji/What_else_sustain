import {seederDistance} from '../../src/game3d/world/residue.js'
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {demoFrame, demoShot, duration, starts} from '../../src/game3d/world/demo.js'

test('one minute tour has seven camera shots and ends with a finished pass', () => {
  assert.equal(duration, 60000)
  assert.equal(starts.length, 7)
  starts.forEach((ms, chapter) => {
    assert.equal(demoFrame(ms).chapter, chapter)
    if (ms) assert.equal(demoFrame(ms - 1).chapter, chapter - 1)
    assert.ok(demoShot(demoFrame(ms)).flat().every(Number.isFinite))
  })
  assert.equal(demoFrame(duration).alternativeProgress, 1)
  assert.ok(demoFrame(duration).altCompleted)
})

test('rewinding clears fire before the seeder and replay returns to harvest', () => {
  assert.equal(demoFrame(14000).ignitedPiles.length, 1)
  assert.equal(demoFrame(24000).ignitedPiles.length, 4)
  for (const ms of [32000, 41000, 60000, 0]) {
    assert.deepEqual(demoFrame(ms).ignitedPiles, [])
    assert.equal(demoFrame(ms).burnState, 'idle')
  }
  assert.equal(demoFrame(41000).activeAlternative, 'happy_seeder')
  assert.equal(demoFrame(0).activeAlternative, null)
  assert.equal(demoFrame(0).harvestProgress, 0)
})

test('tractor wheels cover every straight pass and both turns without jumping', () => {
  assert.equal(seederDistance(0), 0)
  assert.equal(seederDistance(.35), 7)
  assert.ok(Math.abs(seederDistance(1) - (20 + Math.PI * 2.25)) < 1e-8)
  for (let i = 1; i <= 1000; i++) {
    const step = seederDistance(i / 1000) - seederDistance((i - 1) / 1000)
    assert.ok(step >= 0 && step < .06)
  }
})
