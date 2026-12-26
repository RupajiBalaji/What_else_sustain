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
