import test from 'node:test'
import assert from 'node:assert/strict'
import { loadRapier, createMovementWorld } from '../../src/game3d/world/rapierMovement.js'
import { buildObstacles, createBales, overlaps, PLAYER_RADIUS, fieldAvailable, pileVisible,
  BALE_RADIUS, baleSpawn, pickupTime } from '../../src/game3d/world/farmObstacles.js'

const R = await loadRapier()

function scene(t, shapes) {
  const simulation = createMovementWorld(R, shapes, PLAYER_RADIUS)
  t.after(() => simulation.dispose())
  return simulation
}

test('continuous sweep blocks sprinting through a thin wall and slides along it', t => {
  const sim = scene(t, [{ minX: .5, maxX: .51, minZ: -5, maxZ: 5 }])
  const pos = { x: 0, y: 0, z: 0 }
  for (let i = 0; i < 40; i++) sim.move(pos, { x: 5.5, z: .5 }, .4)
  assert.ok(pos.x > .19 && pos.x <= .22, JSON.stringify(pos))
  assert.ok(Math.abs(pos.z - 2) < .04, JSON.stringify(pos))
  sim.move(pos, { x: -2, z: 0 }, .1)
  assert.ok(pos.x < .05)
})

test('obstacles match tier, harvest, collection and parked vehicle visibility', () => {
  const low = buildObstacles(15, false, 0, [])
  const high = buildObstacles(34, true, 255, [])
  for (const pos of [{x:28,z:15}, {x:8.5,z:14.5}, {x:-3.2,z:12.5}]) {
    assert.equal(low.some(o => overlaps(pos,o)), false)
    assert.equal(high.some(o => overlaps(pos,o)), true)
  }
  assert.equal(fieldAvailable('standing','sowing'), false)
  assert.equal(fieldAvailable('harvested','decision'), true)
  for (let i = 0; i < 6; i++) {
    assert.equal(pileVisible(i, 'bale_sell', baleSpawn(i)), true)
    assert.equal(pileVisible(i, 'bale_sell', pickupTime(i)), false)
  }
})

test('field collision stops at trunks, houses, tractor, piles and perimeter', t => {
  const obs = buildObstacles(15, true, 255, [])
  const sim = scene(t, obs)
  for (const [x,z,stop] of [[12,8,10],[18,-21,-16.5],[8.5,10,12.5],[-3.2,10,12.5],[0,60,62]]) {
    const pos = {x,z}
    for(let i=0;i<16;i++) sim.move(pos, { x:0,z:5.5 }, .1)
    assert.ok(pos.z > z && pos.z <= stop+.001, JSON.stringify(pos))
    assert.equal(obs.some(o => overlaps(pos,o)), false, JSON.stringify(pos))
  }
})

test('pushing rolls a loose bale, stops before another, and reset restores origins', t => {
  const [bale, other] = createBales()
  Object.assign(bale,{x:0,z:0})
  Object.assign(other,{x:0,z:3})
  const sim = scene(t,[bale,other])
  const pos = {x:0,z:-1.5}
  for(let i=0;i<40;i++) sim.move(pos,{x:0,z:5.5},.1)
  assert.ok(bale.z > 1 && bale.z <= 3 - 2*BALE_RADIUS, JSON.stringify(bale))
  assert.ok(Math.abs(bale.roll - bale.z / BALE_RADIUS) < .001)
  assert.equal(other.z,3)
  assert.ok(pos.z <= bale.z - BALE_RADIUS - PLAYER_RADIUS + .001)
  assert.equal(createBales()[0].roll,0)
})

test('no movement without contact and a swept collision cannot move a fixed obstacle', t => {
  const [bale] = createBales()
  const sim = scene(t,[bale])
  const pos = {x:10,z:3}
  sim.move(pos,{x:0,z:5.5},.5)
  assert.ok(Math.abs(pos.z-3.55)<.001)
  assert.equal(bale.z,12.5)
  assert.equal(bale.roll,0)
})
