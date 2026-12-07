import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import {
  buildNearestNeighbourTour,
  computeTourDurationSec,
  TOUR_WALK_SPEED,
  TOUR_ACT_SEC
} from '../../src/game3d/state/pileTour.js'
import { STRAW_PILES_DATA } from '../../src/game3d/config/strawData.js'

describe('buildNearestNeighbourTour + 2-opt', () => {
  it('orders all 8 piles from farmer start and completes nominal tour in <= 20s', () => {
    const tour = buildNearestNeighbourTour(STRAW_PILES_DATA, -1.2, 10.0)
    assert.equal(tour.length, STRAW_PILES_DATA.length)
    assert.equal(tour[0].status, 'walking')
    for (let i = 1; i < tour.length; i++) {
      assert.equal(tour[i].status, 'waiting')
      assert.equal(tour[i].acted, false)
    }
    const ids = new Set(tour.map((p) => p.id))
    assert.equal(ids.size, STRAW_PILES_DATA.length)

    const durationSec = computeTourDurationSec(tour, -1.2, 10.0, {
      speed: TOUR_WALK_SPEED,
      stopRadius: 1.8,
      actSec: TOUR_ACT_SEC
    })
    console.log(`[pileTour] Computed nominal 8-pile tour duration: ${durationSec.toFixed(2)}s (order: ${tour.map((p) => p.id).join(' -> ')})`)
    assert.ok(durationSec <= 20.0, `Expected nominal tour duration <= 20s, got ${durationSec.toFixed(2)}s`)
  })
})
