import {seederDistance, runs, discStart, discOffsets, field, seedGrowth, drillEnd} from '../../src/game3d/world/residue.js'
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
  const expected = 8 * 32 + 7 * (Math.PI * 31 / 16 + 5.2)
  assert.ok(Math.abs(seederDistance(1) - expected) < 1e-8)
  for (let i = 1; i <= 1000; i++) {
    const step = seederDistance(i / 1000) - seederDistance((i - 1) / 1000)
    assert.ok(step >= 0 && step <= expected / (1000 * drillEnd) + 1e-9)
  }
})

test('drill discs tile the full cultivated plot with no missing ends or skipped rows', () => {
  assert.deepEqual(field, {west:-30, east:2, south:5, north:36})
  assert.equal(runs.length, 8)
  const spacing = 31 / 80
  let row = 0
  for (const run of runs) {
    const first = discStart(run)
    const last = first + (run.to - run.x)
    assert.equal(Math.min(first, last), field.west)
    assert.equal(Math.max(first, last), field.east)
    for (const offset of discOffsets) {
      assert.ok(Math.abs(run.z + offset - (field.south + (row++ + .5) * spacing)) < 1e-8)
    }
    assert.equal(seedGrowth(run.start, run.start), 0)
    assert.equal(seedGrowth(demoFrame(starts[6]).alternativeProgress, run.end), 1)
  }
  assert.equal(row, 80)
})
