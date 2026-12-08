export const ROLES = ['farmer', 'student', 'homemaker', 'citizen']

export const ROLE_RECOMMENDED_AREAS = {
  farmer: ['farm', 'water_power', 'waste', 'plastic', 'kitchen'],
  student: ['plastic', 'water_power', 'waste', 'kitchen', 'farm'],
  homemaker: ['kitchen', 'water_power', 'waste', 'plastic', 'farm'],
  citizen: ['waste', 'plastic', 'water_power', 'kitchen', 'farm'],
}

/**
 * Returns the editorial area order for a given role (no numeric weights).
 * @param {string} role
 * @returns {string[]}
 */
export function getRecommendedAreas(role) {
  return ROLE_RECOMMENDED_AREAS[role] || ROLE_RECOMMENDED_AREAS.citizen
}
