import test from 'node:test'
import assert from 'node:assert/strict'
import { harvestClock, cutterZ, inFinalPass, PASS_X, PASS_MS } from '../../src/game3d/world/harvest.js'

test('pause and resume preserve the cutter position and completion deadline', () => {
  const clock = harvestClock(100)
  const mid = 100 + PASS_MS / 2
  assert.equal(clock.toggle(mid), true)
  assert.equal(clock.progress(mid + 60000), 0.5)
  assert.equal(clock.toggle(mid + 60000), false)
  assert.equal(clock.progress(mid + 60000), 0.5)
  assert.equal(clock.progress(100 + PASS_MS + 60000), 1)
})

test('the last strip fits the header and the cut spans every column', () => {
  assert.ok(inFinalPass({ x: PASS_X + 1.89 }))
  assert.ok(!inFinalPass({ x: PASS_X - 1.91 }))
  assert.ok(cutterZ(0) < 5.88 && cutterZ(1) > 34.12)
  assert.equal(cutterZ(0.5), 20)
})
