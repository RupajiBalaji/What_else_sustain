import { safeStorage } from './safeStorage.js'

const PROFILE_STORAGE_KEY = 'wes_user_profile'
const SESSION_ID_KEY = 'wes_session_id'

export const VALID_ROLES = ['farmer', 'student', 'citizen', 'homemaker']
export const VALID_AGE_BANDS = ['under_13', '13_17', '18_24', '25_plus']
export const VALID_FARMER_STATES = ['Andhra Pradesh', 'Telangana', 'Punjab', 'Haryana', 'Other']
export const VALID_FARMER_CROPS = ['Paddy (Rice)', 'Wheat', 'Cotton', 'Sugarcane', 'Other']
export const VALID_PLACE_TYPES = ['City', 'Town', 'Village']

export function getOrCreateSessionId() {
  let sid = safeStorage.getItem(SESSION_ID_KEY)
  if (!sid) {
    sid = `wes_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`
    safeStorage.setItem(SESSION_ID_KEY, sid)
  }
  return sid
}

export function loadUserProfile() {
  try {
    const raw = safeStorage.getItem(PROFILE_STORAGE_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw)
    if (!parsed || !VALID_ROLES.includes(parsed.role)) return null
    return parsed
  } catch {
    return null
  }
}

export function normalizeProfile(profile) {
  if (!profile || !VALID_ROLES.includes(profile.role)) return null
  const isUnder13 = profile.ageBand === 'under_13'
  const cleanNickname = isUnder13
    ? null
    : String(profile.nickname || 'Guest').trim().slice(0, 20) || 'Guest'

  return {
    role: profile.role,
    ageBand: VALID_AGE_BANDS.includes(profile.ageBand) ? profile.ageBand : null,
    state: profile.role === 'farmer' && VALID_FARMER_STATES.includes(profile.state) ? profile.state : null,
    crop: profile.role === 'farmer' && VALID_FARMER_CROPS.includes(profile.crop) ? profile.crop : null,
    acres: profile.role === 'farmer' ? Math.max(1, Math.min(500, Number(profile.acres) || 5)) : null,
    placeType: (profile.role === 'citizen' || profile.role === 'homemaker') && VALID_PLACE_TYPES.includes(profile.placeType) ? profile.placeType : null,
    classCode: profile.role === 'student' && !isUnder13 && profile.classCode
      ? String(profile.classCode).toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8)
      : null,
    nickname: cleanNickname || (isUnder13 ? null : 'Guest'),
    language: ['en', 'te', 'hi'].includes(profile.language) ? profile.language : 'en',
    consentAccepted: Boolean(profile.consentAccepted),
    updatedAt: new Date().toISOString()
  }

}

export function saveUserProfile(profile) {
  const normalized = normalizeProfile(profile)
  if (!normalized) return null
  const isUnder13 = normalized.ageBand === 'under_13'
  const previousCode = safeStorage.getItem('wes_student_class_code')
  if (previousCode && (isUnder13 || (normalized.role === 'student' && normalized.classCode !== previousCode))) {
    safeStorage.removeItem('wes_student_class_code')
    safeStorage.removeItem(SESSION_ID_KEY)
    safeStorage.removeItem('wes_quiz_sessions_v1')
  }
  safeStorage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(normalized))

  // Pre-fill existing Your Farm / Scenario Director config for Farmer so they are not asked twice
  if (normalized.role === 'farmer') {
    try {
      const existingFarm = JSON.parse(safeStorage.getItem('wes_farm_config') || '{}')
      safeStorage.setItem('wes_farm_config', JSON.stringify({
        ...existingFarm,
        state: normalized.state || existingFarm.state || 'Telangana',
        crop: normalized.crop || existingFarm.crop || 'Paddy (Rice)',
        acres: normalized.acres || existingFarm.acres || 5
      }))
    } catch {
      // Safe fallback
    }
  }

  if (normalized.classCode) {
    safeStorage.setItem('wes_student_class_code', normalized.classCode)
  }

  return normalized
}

export function clearUserProfile() {
  safeStorage.removeItem(PROFILE_STORAGE_KEY)
}

export function validateProfileForm(role, form) {
  const errors = {}
  if (!VALID_ROLES.includes(role)) {
    errors.role = 'Please select a role.'
    return { valid: false, errors }
  }

  const isUnder13 = (role === 'student' || role === 'citizen' || role === 'homemaker') && form?.ageBand === 'under_13'

  if ((role === 'student' || role === 'citizen' || role === 'homemaker') && !VALID_AGE_BANDS.includes(form?.ageBand)) {
    errors.ageBand = 'Please select an age band.'
  }

  if (role === 'farmer') {
    if (!VALID_FARMER_STATES.includes(form?.state)) {
      errors.state = 'Please select your state.'
    }
    const acresNum = Number(form?.acres)
    if (!Number.isFinite(acresNum) || acresNum < 1 || acresNum > 500) {
      errors.acres = 'Acres must be between 1 and 500.'
    }
  }

  if ((role === 'citizen' || role === 'homemaker') && !isUnder13 && !VALID_PLACE_TYPES.includes(form?.placeType)) {
    errors.placeType = 'Please select your place type.'
  }

  if (!isUnder13) {
    const nick = String(form?.nickname ?? 'Guest').trim()
    if (nick.length < 2 || nick.length > 20) {
      errors.nickname = 'Nickname must be 2 to 20 characters.'
    }
  }

  if (!form?.consentAccepted) {
    errors.consent = 'Please accept the privacy notice to continue.'
  }

  return { valid: Object.keys(errors).length === 0, errors }
}

/**
 * Role-aware framing (copy only, identical simulation engine & numbers).
 */
export function getRoleFraming(role, t) {
  const isFarmer = role === 'farmer'
  if (isFarmer) {
    return {
      isFarmer: true,
      decisionHeadline: t ? t('framing.farmerDecision') : 'Your farm',
      reportHeadline: t ? t('framing.farmerReport') : 'Your Farm Season Report',
      pledgeText: t ? t('framing.farmerPledge') : 'I commit to testing sustainable residue choices on my farm before burning.'
    }
  }
  return {
    isFarmer: false,
    decisionHeadline: t ? t('framing.nonFarmerDecision') : "Step into a farmer's shoes",
    reportHeadline: t ? t('framing.nonFarmerReport') : "Step into a farmer's shoes — Season Report",
    pledgeText: t ? t('framing.nonFarmerPledge') : 'Having stepped into a farmer’s shoes, I understand the trade-offs and support practical alternatives.'
  }
}

export async function logSessionEvent(eventType, payload = {}) {
  try {
    const sessionId = getOrCreateSessionId()
    await fetch('/api/sessions/events', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        session_id: sessionId,
        event_type: eventType,
        payload
      })
    })
  } catch {
    // Non-blocking telemetry
  }
}
