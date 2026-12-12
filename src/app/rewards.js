/**
 * Per-role and per-scenario pledge & rewards store (localStorage, no personal data).
 */

const REWARDS_KEY = 'wes_app_rewards_v1'

const RANKS = [
  { minXp: 0, label: 'Starter' },
  { minXp: 30, label: 'Explorer' },
  { minXp: 80, label: 'Steward' },
  { minXp: 150, label: 'Guardian' },
]

function computeRank(xp) {
  let rank = RANKS[0].label
  for (const r of RANKS) {
    if (xp >= r.minXp) rank = r.label
  }
  return rank
}

function readStore() {
  try {
    const raw = localStorage.getItem(REWARDS_KEY)
    return raw ? JSON.parse(raw) : {}
  } catch {
    return {}
  }
}

function writeStore(store) {
  try {
    localStorage.setItem(REWARDS_KEY, JSON.stringify(store))
  } catch {
    // Ignore storage errors
  }
}

export function getRoleRewards(role = 'citizen') {
  const store = readStore()
  const entry = store[role] || { xp: 0, pledgedIds: [], achievements: [] }
  const xp = Number(entry.xp || 0)
  const pledgedIds = Array.isArray(entry.pledgedIds) ? entry.pledgedIds : []
  const achievements = Array.isArray(entry.achievements) ? entry.achievements : []
  return {
    xp,
    rank: computeRank(xp),
    pledgedIds,
    achievements,
  }
}

export function recordSimPledge(role = 'citizen', simId) {
  if (!simId) return getRoleRewards(role)
  const store = readStore()
  const cur = store[role] || { xp: 0, pledgedIds: [], achievements: [] }
  const pledgedSet = new Set(Array.isArray(cur.pledgedIds) ? cur.pledgedIds : [])
  const isNew = !pledgedSet.has(simId)
  if (!isNew) {
    return getRoleRewards(role)
  }
  pledgedSet.add(simId)
  const xp = Number(cur.xp || 0) + 30
  const achievements = new Set(Array.isArray(cur.achievements) ? cur.achievements : [])
  if (pledgedSet.size >= 1) achievements.add('first_pledge')
  if (pledgedSet.size >= 3) achievements.add('three_pledges')
  if (pledgedSet.size >= 5) achievements.add('five_pledges')
  store[role] = {
    xp,
    pledgedIds: [...pledgedSet],
    achievements: [...achievements],
  }
  writeStore(store)
  return getRoleRewards(role)
}
