import { safeStorage } from '../utils/safeStorage.js'
/**
 * Per-role and per-scenario pledge & rewards store (localStorage, no personal data).
 */

const REWARDS_KEY = 'wes_app_rewards_v1'

const RANKS = [
  { minXp: 0, label: 'Starter', hi: 'शुरुआत', te: 'ప్రారంభం' },
  { minXp: 30, label: 'Explorer', hi: 'खोजकर्ता', te: 'అన్వేషకుడు' },
  { minXp: 80, label: 'Steward', hi: 'देखभालकर्ता', te: 'సంరక్షకుడు' },
  { minXp: 150, label: 'Guardian', hi: 'रक्षक', te: 'రక్షకుడు' },
]

export function rankLabel(rank, language) {
  return RANKS.find(r => r.label === rank)?.[language] || rank
}

export const PLEDGE_XP = 30

function readStore() {
  try {
    const data = JSON.parse(safeStorage.getItem(REWARDS_KEY))
    if (data && typeof data === 'object' && !Array.isArray(data)) return data
  } catch {
    // Ignore an unreadable local save.
  }
  return {}
}

function uniqueIds(values) {
  return [...new Set(Array.isArray(values) ? values.filter(id => typeof id === 'string' && id.trim()) : [])]
}

function normalize(entry) {
  const pledgedIds = uniqueIds(entry?.pledgedIds)
  const xp = pledgedIds.length * PLEDGE_XP
  const achievements = new Set(uniqueIds(entry?.achievements))
  if (pledgedIds.length >= 1) achievements.add('first_pledge')
  if (pledgedIds.length >= 3) achievements.add('three_pledges')
  if (pledgedIds.length >= 5) achievements.add('five_pledges')
  return { xp, pledgedIds, achievements: [...achievements] }
}

export function getRoleRewards(role = 'citizen') {
  const entry = normalize(readStore()[role])
  const rank = RANKS.filter(r => entry.xp >= r.minXp).at(-1).label
  return { ...entry, rank, nextXp: RANKS.find(r => r.minXp > entry.xp)?.minXp }
}

// All devices use the same India calendar as the weekly classroom board.
export function challengeDay(now = Date.now()) {
  return Math.floor((now + 330 * 60000) / 86400000)
}

function progress(entry, today) {
  const monday = today - (today + 3) % 7
  const last = entry?.last
  const active = last === today || last === today - 1
  const streak = active && Number.isSafeInteger(entry.streak) && entry.streak > 0 ? entry.streak : 0
  const best = Number.isSafeInteger(entry?.best) ? Math.max(entry.best, streak) : streak
  const weekly = entry?.monday === monday ? uniqueIds(entry.weekly) : []
  return { monday, last, streak, best, weekly }
}

export function getChallenge(role, today = challengeDay()) {
  return progress(readStore()[role]?.challenge, today)
}

export function recordSimPledge(role = 'citizen', simId, today = challengeDay()) {
  const store = readStore()
  const entry = normalize(store[role])
  if (typeof simId === 'string' && simId.trim()) {
    const challenge = progress(store[role]?.challenge, today)
    if (challenge.last !== today) {
      challenge.last = today
      challenge.streak++
      challenge.best = Math.max(challenge.best, challenge.streak)
    }
    if (!challenge.weekly.includes(simId)) challenge.weekly.push(simId)
    entry.pledgedIds.push(simId)
    store[role] = { ...normalize(entry), challenge }
    safeStorage.setItem(REWARDS_KEY, JSON.stringify(store))
  }
  return getRoleRewards(role)
}
