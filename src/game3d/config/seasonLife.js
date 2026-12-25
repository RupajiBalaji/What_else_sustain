import { getSeasonEvent, GAME_BALANCE } from './gameBalance.js'
import { computeChoiceFinancials } from './economy.js'

const conditions = {
  rain: { sky: 'rain', speedMs: 4.6 },
  wind_high: { sky: 'gale', speedMs: 7.2 },
  distant_smoke: { sky: 'haze', speedMs: 3.1 },
  inspector: { sky: 'heat', speedMs: 1.7 },
  subsidy: { sky: 'clear', speedMs: 3.8 }
}

// Keep conditions stable when the player compares choices or rewinds.
// A shuffled deck gives each existing event one turn per five seasons.
export function drawDeck(random = Math.random) {
  const deck = GAME_BALANCE.EVENTS.map(e => e.id)
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    const pick = deck[j]
    deck[j] = deck[i]
    deck[i] = pick
  }
  return deck
}

export function seasonLife(state) {
  const season = state.seasonIndex || 1
  const index = (season - 1) % GAME_BALANCE.EVENTS.length
  const id = state.eventDeck?.[index]
  const event = GAME_BALANCE.EVENTS.find(e => e.id === id) || getSeasonEvent(season)
  return { event, ...conditions[event.visualCue] }
}

export function eventResponse(state) {
  return state.history?.find(item => item.seasonIndex === state.seasonIndex && item.response)?.response
}

const fields = ['money', 'soilHealth', 'villageHealth', 'reputation', 'farmerXP']
export function previewResponse(state, key) {
  if (key !== 'optionA' && key !== 'optionB') return null
  const { event } = seasonLife(state)
  const option = event[key]
  const next = option.apply(state)
  const changes = fields.map(field => [field, next[field] - state[field]]).filter(([,amount]) => amount)
  return { changes, affordable: state.money >= (option.cost || 0), cost: option.cost || 0, next }
}

export function respondToEvent(state, key) {
  const last = state.history?.at(-1)
  if (!last || last.seasonIndex !== state.seasonIndex || eventResponse(state)) return state
  const preview = previewResponse(state, key)
  if (!preview?.affordable) return state
  const response = { id: seasonLife(state).event.id, key, changes: preview.changes }
  const level = GAME_BALANCE.LEVELS.filter(l => preview.next.farmerXP >= l.xpNeeded).at(-1)
  const netSeasonBalance = (last.netSeasonBalance ?? 0) + preview.next.money - state.money
  return { ...preview.next, farmerLevel: level?.level ?? state.farmerLevel,
    history: [...state.history.slice(0, -1), { ...last, netSeasonBalance, response }] }
}

// A village teacher, a grower and a co-op operator each have different priorities.
export function villageReaction(state, method, farm, crmSubsidyMode) {
  const { sky } = seasonLife(state)
  const previous = state.history?.at(-1)?.choiceKey
  const { upfrontCost } = computeChoiceFinancials(method, {
    seasonIndex: state.seasonIndex, acres: farm?.acres, crmSubsidyMode
  })
  if (method === 'burn') {
    const line = previous === 'burn' ? 'repeat' : state.villageHealth < 60 ? 'health' :
      sky === 'gale' || sky === 'haze' ? 'wind' : 'school'
    return { speaker: 0, line }
  }
  if (upfrontCost > state.money) return { speaker: 2, line: 'budget', shortfall: upfrontCost - state.money }
  if (method === 'bale_sell') return { speaker: 2, line: sky === 'rain' ? 'wet' : 'buyer' }
  if (method === 'happy_seeder') return { speaker: 2, line: /^wheat/i.test(farm?.crop) ? 'crop' : 'drill' }
  const line = state.soilHealth < 55 ? 'soil' : method === 'compost' ? 'compost' :
    sky === 'rain' ? 'dampSoil' : 'mulch'
  return { speaker: 1, line }
}

export function openingDeck(random = Math.random) {
  const rain = 'event_unseasonal_rain'
  return [rain, ...drawDeck(random).filter(id => id !== rain)]
}
