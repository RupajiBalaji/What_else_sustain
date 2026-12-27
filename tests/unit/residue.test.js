import test from 'node:test'
import assert from 'node:assert/strict'
import { flameHeat, nearPlume } from '../../src/game3d/world/burnEffects.js'
import { pileVisible } from '../../src/game3d/world/farmObstacles.js'
import { strawSweep, hitchMotion, seederCoverage, runs, seederPose, discStart, trailLength, mulchSpread } from '../../src/game3d/world/residue.js'

test('drill lifts through every turn, lowers at reentry and parks raised', () => {
  for (const [i, run] of runs.entries()) {
    assert.deepEqual(hitchMotion(run.start), { lift: 0, steering: 0 })
    assert.equal(hitchMotion(run.end).lift, 0)
    const next = runs[i + 1]
    if (!next) break
    const turn = hitchMotion(run.end + (next.start - run.end) * .25)
    assert.equal(turn.lift, 1)
    assert.equal(Math.sign(turn.steering), i % 2 ? -1 : 1)
  }
  assert.deepEqual(hitchMotion(1), { lift: 1, steering: 0 })
})

test('straw follows the discs in both directions and resets on rewind', () => {
  assert.equal(pileVisible(0, 'happy_seeder', 0), false)
  assert.equal(pileVisible(0, null, 0), true)
  for (const run of runs) {
    const x = discStart(run) + (run.to - run.x) / 2
    assert.equal(strawSweep(run, x, run.end), 1)
    assert.ok(Math.abs(strawSweep(run, x, (run.start + run.end) / 2) - .5) < 1e-9)
    assert.equal(strawSweep(run, x, run.start), 0)
  }
})

test('individual piles warm up and cool before the smoke clears', () => {
  assert.equal(flameHeat(0), 0)
  assert.ok(flameHeat(.2) < flameHeat(1))
  assert.equal(flameHeat(4), 1)
  assert.ok(flameHeat(7) < flameHeat(5))
  assert.equal(flameHeat(8), 0)
})

test('village cue depends on the visible plume footprint and active particle count', () => {
  const matrices = new Float32Array(32)
  matrices[16] = 3
  matrices[28] = 12
  matrices[30] = 40
  assert.equal(nearPlume({ x: 12, z: 40 }, matrices, 2), true)
  assert.equal(nearPlume({ x: 12, z: 40 }, matrices, 0), false)
  assert.equal(nearPlume({ x: -6, z: 42 }, matrices, 2), false)
})

test('drill trails terminate at the trailing discs in both directions', () => {
  for (const run of runs) {
    assert.equal(trailLength(run, run.start), 0)
    for (const p of [run.start, (run.start + run.end) / 2, run.end]) {
      const pose = seederPose(p)
      const edge = discStart(run) + trailLength(run, p)
      assert.ok(Math.abs(edge - (pose.x - Math.sin(pose.yaw) * 2.6)) < 1e-6)
      assert.equal(pose.z, run.z)
    }
    assert.equal(trailLength(run, 1), run.to - run.x)
  }
})

test('turns are continuous and mulch reaches all piles in sequence', () => {
  for (const p of runs.flatMap(run => [run.start, run.end])) {
    const a = seederPose(p - .000001)
    const b = seederPose(p + .000001)
    assert.ok(Math.hypot(a.x - b.x, a.z - b.z) < .001)
  }
  assert.ok(mulchSpread(.4, 0) > mulchSpread(.4, 4))
  assert.equal(mulchSpread(0, 0), 0)
  assert.equal(mulchSpread(1, 7), 1)
})

test('coverage only advances on the field and follows rewinds', () => {
  assert.equal(seederCoverage(0).percent, 0)
  for (const [i, run] of runs.entries()) {
    const end = seederCoverage(run.end)
    assert.equal(end.pass, i + 1)
    assert.equal(end.percent, Math.floor((i + 1) * 100 / runs.length))
    const next = runs[i + 1]
    if (next) {
      assert.deepEqual(seederCoverage((run.end + next.start) / 2), end)
      assert.equal(seederCoverage(next.start).pass, i + 2)
    }
  }
  assert.equal(seederCoverage(1).percent, 100)
  assert.equal(seederCoverage(runs.at(-1).end - .0001).percent, 99)
  assert.equal(seederCoverage(runs[3].end).percent, 50)
})
