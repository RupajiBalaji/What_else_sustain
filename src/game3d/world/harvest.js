// The sequence shows the last header-width strip of the field.
export const PASS_X = -19
export const HEADER_OFFSET = 2.7
export const PASS_LENGTH = 29
export const PASS_MS = 8500

export function cutterZ(progress) {
  return 5.5 + PASS_LENGTH * progress
}

export function inFinalPass(row) {
  return Math.abs(row.x - PASS_X) <= 1.9
}

export function harvestClock(start) {
  let origin = start
  let pausedAt = null
  return {
    progress(now) {
      return Math.max(0, Math.min(1, ((pausedAt ?? now) - origin) / PASS_MS))
    },
    toggle(now) {
      if (pausedAt === null) pausedAt = now
      else {
        origin += now - pausedAt
        pausedAt = null
      }
      return pausedAt !== null
    }
  }
}
