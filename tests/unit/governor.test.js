import test from 'node:test'
import assert from 'node:assert/strict'
import { createGovernor } from '../../src/game3d/perf/PerformanceGovernor.js'

function monitor() {
  const sample = createGovernor()
  return (seconds, overrides = {}) => {
    const changes = []
    for (let i = 0; i < seconds * 2; i++) {
      const next = sample({ active: true, locked: false, quality: 'high', dprScale: 1,
        fps: 20, elapsed: 500, ...overrides })
      if (next) changes.push(next)
    }
    return changes
  }
}

test('loading and locked time do not count toward 10s warmup or 5s slowdown', () => {
  const run = monitor()
  assert.deepEqual(run(30, { active: false }), [])
  assert.deepEqual(run(30, { locked: true }), [])
  assert.deepEqual(run(14.5), [])
  assert.deepEqual(run(0.5), [{ quality: 'high', dprScale: 0.85 }])
  assert.deepEqual(run(5, { dprScale: 0.85, fps: 4 }), [{ quality: 'medium', dprScale: 1 }])
})

test('slowdown must be continuous, including across pauses and cinematic transitions', () => {
  for (const interruption of [{ fps: 24 }, { locked: true }, { active: false }, { elapsed: 6000 }]) {
    const run = monitor()
    assert.deepEqual(run(14), [])
    assert.deepEqual(run(1, interruption), [])
    assert.deepEqual(run(4.5), [])
    assert.equal(run(0.5).length, 1)
  }
})

test('recovery requires 20s stable frames per step and restores resolution first', () => {
  const run = monitor()
  const fast = { quality: 'medium', fps: 36, dprScale: 0.85 }
  assert.deepEqual(run(29.5, fast), [])
  assert.deepEqual(run(0.5, fast), [{ quality: 'medium', dprScale: 1 }])
  assert.deepEqual(run(20, { ...fast, dprScale: 1 }), [{ quality: 'high', dprScale: 1 }])
  assert.deepEqual(run(30, { fps: 60 }), [])
  assert.deepEqual(run(30, { quality: 'low', dprScale: 0.85 }), [])
})

test('persistent stalls reduce 3D resolution early without overriding a locked tier', () => {
  const run = monitor()
  assert.deepEqual(run(3, { fps: 2, locked: true }), [])
  assert.deepEqual(run(3, { fps: 2, active: false }), [])
  assert.deepEqual(run(1, { fps: 2 }), [])
  assert.deepEqual(run(1, { fps: 30 }), [])
  assert.deepEqual(run(1.5, { fps: 2 }), [{ quality: 'low', dprScale: 0.65 }])
  assert.deepEqual(run(4, { fps: 2, quality: 'low', dprScale: 0.65 }), [])
})

test('phone quality drops preserve resolution reductions and recover gradually', () => {
  const sample = createGovernor({ mobile: true })
  let state = { quality: 'medium', dprScale: 1 }
  function play(seconds, fps) {
    for (let i = 0; i < seconds * 2; i++) {
      const next = sample({ active: true, locked: false, fps, elapsed: 500, ...state })
      if (next) state = next
    }
    return state
  }
  assert.deepEqual(play(15, 18), { quality: 'medium', dprScale: .85 })
  assert.deepEqual(play(5, 18), { quality: 'low', dprScale: .85 })
  assert.deepEqual(play(5, 18), { quality: 'low', dprScale: .75 })
  assert.deepEqual(play(20, 45), { quality: 'low', dprScale: .85 })
  assert.deepEqual(play(60, 45), { quality: 'medium', dprScale: 1 })
})

test('critical phone slowdowns respect manual settings', () => {
  const sample = createGovernor({ mobile: true })
  const input = { active: true, fps: 6, elapsed: 500, quality: 'medium', dprScale: 1 }
  for (let i = 0; i < 8; i++) assert.equal(sample({ ...input, locked: true }), null)
  assert.equal(sample(input), null)
  assert.equal(sample(input), null)
  assert.deepEqual(sample(input), { quality: 'low', dprScale: .65 })
})
