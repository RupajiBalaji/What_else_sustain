import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { buildNearestNeighbourTour } from '../../src/game3d/state/pileTour.js'
import { STRAW_PILES_DATA } from '../../src/game3d/config/strawData.js'

describe('buildNearestNeighbourTour', () => {
  it('orders all 8 piles by greedy nearest-neighbour from farmer start', () => {
    const tour = buildNearestNeighbourTour(STRAW_PILES_DATA, -1.2, 10.0)
    assert.equal(tour.length, STRAW_PILES_DATA.length)
    assert.equal(tour[0].id, 'straw_1')
    assert.equal(tour[0].status, 'walking')
    for (let i = 1; i < tour.length; i++) {
      assert.equal(tour[i].status, 'waiting')
      assert.equal(tour[i].acted, false)
    }
    const ids = new Set(tour.map((p) => p.id))
    assert.equal(ids.size, STRAW_PILES_DATA.length)
  })
})
