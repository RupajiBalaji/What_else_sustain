import test from 'node:test'
import assert from 'node:assert/strict'
import { projectVillage, futureMethods } from '../../src/game3d/config/futures.js'
import { computeSeasonOutcome } from '../../src/game3d/config/economy.js'

const start = Object.freeze({ soilHealth: 62, villageHealth: 59, seasonIndex: 4, money: 4500, streak: 2 })
test('each branch starts at the same untouched decision snapshot and runs two seasons per year', () => {
  for (const method of futureMethods) {
    const options = { start, method, acres: 3, crmSubsidyMode: 'individual_50' }
    const model = projectVillage(options)
    assert.deepEqual(model.burn[0], model.alternate[0])
    assert.equal(model.burn[0].cash, start.money)
    assert.equal(model.burn[0].net, 0)
    assert.equal(model.alternate.length, 21)
    const first = computeSeasonOutcome(method, start, options)
    const second = computeSeasonOutcome(method, { seasonIndex: 5, soilHealth: first.nextSoil,
      villageHealth: first.nextVillage, money: first.nextMoney }, options)
    assert.equal(model.alternate[1].cash, second.nextMoney)
    assert.equal(model.alternate[1].net, first.netSeasonBalance + second.netSeasonBalance)
    assert.equal(model.alternate[1].soil, second.nextSoil)
    assert.equal(model.alternate[1].health, second.nextVillage)
    assert.equal(model.alternate[20].unburned, 40)
    assert.equal(model.burn[20].unburned, 0)
    assert.equal(model.alternate[20].cover, ['happy_seeder','mulch'].includes(method) ? 40 : 0)
    assert.deepEqual(model, projectVillage(options))
  }
})
test('negative earnings remain visible after cash runs out and the two paths stay independent', () => {
  const base = projectVillage({ method: 'mulch' })
  const subsidy = projectVillage({ method: 'mulch', crmSubsidyMode: 'chc_80' })
  assert.deepEqual(base.burn, subsidy.burn)
  assert.ok(subsidy.alternate[5].net > base.alternate[5].net)
  assert.equal(base.burn.at(-1).cash, 0)
  assert.ok(base.burn.at(-1).net < -12000)
  assert.ok(base.alternate[5].soil > base.burn[5].soil)
  assert.equal(projectVillage({ method: 'compost', acres: 90 }).acres, 20)
  assert.throws(() => projectVillage({ method: 'unknown' }), RangeError)
})
