import { computeSeasonOutcome, CRM_SUBSIDY_MODES } from './economy.js'
import { GAME_BALANCE } from './gameBalance.js'

export const futureMethods = ['happy_seeder', 'mulch', 'bale_sell', 'compost']
export const futureYears = [0, 1, 5, 10, 20]

// Both branches start before payment. Record net earnings separately from the
// game's cash balance, which cannot go below zero even during loss-making years.
export function projectVillage({ start, method, acres, crmSubsidyMode = 'none' }) {
  if (!futureMethods.includes(method)) throw new RangeError('Unknown residue method')
  const size = Math.max(1, Math.min(20, Number(acres) || 5))
  const initial = { ...GAME_BALANCE.INITIAL_STATE, ...start }
  function run(choice) {
    let state = initial
    let net = 0
    let cover = 0
    let unburned = 0
    const years = []
    for (let i = 0; i <= futureYears.at(-1) * 2; i++) {
      if (i % 2 === 0) {
        years.push({ year: i / 2, soil: state.soilHealth, health: state.villageHealth,
          net, cash: state.money, cover, unburned })
      }
      if (i === futureYears.at(-1) * 2) break
      const result = computeSeasonOutcome(choice, state, { acres: size, crmSubsidyMode })
      net += result.netSeasonBalance
      if (choice === 'mulch' || choice === 'happy_seeder') cover++
      if (choice !== 'burn') unburned++
      state = {
        seasonIndex: state.seasonIndex + 1, money: result.nextMoney,
        soilHealth: result.nextSoil, villageHealth: result.nextVillage,
        reputation: result.nextRep, streak: result.nextStreak
      }
    }
    return years
  }
  return {
    acres: size, discount: (CRM_SUBSIDY_MODES[crmSubsidyMode]?.discount || 0) * 100,
    burn: run('burn'), alternate: run(method)
  }
}
