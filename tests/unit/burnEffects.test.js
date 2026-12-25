import test from 'node:test'
import assert from 'node:assert/strict'
import { burnFraction, windVector, plume } from '../../src/game3d/world/burnEffects.js'

test('separate ignition times cool independently and clamp at ash', () => {
  assert.equal(burnFraction(1000, 9000), 1)
  assert.equal(burnFraction(7000, 9000), .25)
  assert.equal(burnFraction(7000, 6999), 0)
  assert.equal(burnFraction(1000, 30000), 1)
})

test('wind uses north +Z and east +X, with buoyancy before drift', () => {
  const start = {x: -3.2, z: 12.5}
  const north = windVector({directionDeg: 0, speedMs: 4})
  const east = windVector({directionDeg: 90, speedMs: 4})
  assert.equal(north.x, 0)
  assert.equal(north.z, 4)
  assert.equal(east.x, 4)
  const early = plume({}, start, north, .4, 0, 1)
  assert.ok(early.y > 2 && early.z - start.z < 1)
  assert.ok(plume({}, start, north, 10, 0, 1).z > 42)
  assert.ok(plume({}, start, east, 10, 0, 1).x > 30)
})
