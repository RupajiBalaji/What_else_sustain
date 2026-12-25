import { GAME_BALANCE } from '../game3d/config/gameBalance.js'
import { safeStorage } from '../utils/safeStorage.js'

export function readFarm() {
  try {
    return JSON.parse(safeStorage.getItem('wes_season_save'))
  } catch {
    return null
  }
}

export function passportProgress(rewards, activities, farm) {
  const seasons = new Map()
  for (const row of Array.isArray(farm?.history) ? farm.history : []) {
    if (Number.isInteger(row?.seasonIndex) && row.seasonIndex > 0 && row.choiceKey) {
      seasons.set(row.seasonIndex, row.choiceKey)
    }
  }
  const clean = [...seasons.values()].filter(key =>
    ['mulch', 'bale_sell', 'compost', 'happy_seeder'].includes(key)).length
  const xp = Number.isFinite(farm?.farmerXP) ? Math.max(0, farm.farmerXP) : 0
  const levels = GAME_BALANCE.LEVELS
  const remaining = activities.filter(item => !rewards.pledgedIds.includes(item.simulation.ref))
  const count = activities.length - remaining.length
  return {
    count, next: remaining[0], xp, seasons: seasons.size, clean,
    level: levels.filter(l => xp >= l.xpNeeded).at(-1).level,
    nextXp: levels.find(l => l.xpNeeded > xp)?.xpNeeded,
    stamps: [
      [count, 1], [count, 3], [count, 5], [clean, 1], [clean, 3],
      [Math.min(count, 3) + Math.min(clean, 1), 4],
    ],
  }
}
