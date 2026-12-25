/** Game animation timing only. Coordinates use +Z north and +X east. */
export const BURN_SECONDS = 8

export function burnFraction(start, now) {
  return Math.min(1, Math.max(0, (now - start) / (BURN_SECONDS * 1000)))
}

export function windVector({ directionDeg, speedMs }) {
  const radians = directionDeg * Math.PI / 180
  return { x: Math.sin(radians) * speedMs, z: Math.cos(radians) * speedMs }
}

// Hot smoke first rises, then travels downwind as the plume spreads.
// Use age rather than accumulated frame steps so slow devices follow the same path.
export function plume(out, source, wind, age, seed, motion) {
  const distance = age - 1 + Math.exp(-age)
  const swirl = Math.sin(seed + age * 1.8 * motion)
  const spread = .28 + age * .19
  out.x = source.x + wind.x * distance + (Math.sin(seed) + .35 * swirl) * spread
  out.z = source.z + wind.z * distance + (Math.cos(seed) - .35 * swirl) * spread
  out.y = 1.25 + 3.6 * (1 - Math.exp(-age * .8)) + age * (.16 + .12 * swirl)
  return out
}

// Animation cues only. No effect on game scores or simulated health values.
export function flameHeat(age) {
  const t = Math.max(0, Math.min(1, (age - 5) / (BURN_SECONDS - 5)))
  return Math.max(0, Math.min(1, age / 0.75)) * (1 - t * t * (3 - 2 * t))
}

export function nearPlume(person, matrices, count) {
  for (let i = 0; i < count * 16; i += 16) {
    const dx = person.x - matrices[i + 12]
    const dz = person.z - matrices[i + 14]
    const radius = Math.hypot(matrices[i], matrices[i + 1], matrices[i + 2])
    if (radius > 0.4 && dx * dx + dz * dz < (radius + 1.5) ** 2) return true
  }
  return false
}
