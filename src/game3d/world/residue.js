// World-space passes. Each strip begins at the trailing seed discs.
export const runs = [
  { start: 0, end: .35, x: .5, to: -6.5, z: 13 },
  { start: .45, end: .78, x: -6.5, to: .5, z: 15.5 },
  { start: .84, end: 1, x: .5, to: -5.5, z: 17.5 }
]
export const clamp = n => Math.min(1, Math.max(0, n))
export const ease = t => clamp(t) ** 2 * (3 - 2 * clamp(t))
export const discStart = run => run.x - Math.sign(run.to - run.x) * 2.6
export const trailLength = (run, p) => p <= run.start ? 0 : (run.to - run.x) * clamp((p - run.start) / (run.end - run.start))
// Arc length along straight rows and semicircular turns, independent of frame rate.
export function seederDistance(p) {
  let distance = 0
  for (const [index, run] of runs.entries()) {
    distance += Math.abs(trailLength(run, p))
    const next = runs[index + 1]
    if (next && p > run.end) {
      const turn = clamp((p - run.end) / (next.start - run.end))
      distance += Math.PI * Math.abs(next.z - run.z) * turn / 2
    }
  }
  return distance
}

export function seederPose(p) {
  for (const [index, run] of runs.entries()) {
    const direction = Math.sign(run.to - run.x)
    if (p <= run.end || index === runs.length - 1) {
      return { x: run.x + trailLength(run, p), z: run.z, yaw: direction * Math.PI / 2 }
    }
    const next = runs[index + 1]
    if (p < next.start) {
      const angle = Math.PI * (p - run.end) / (next.start - run.end)
      const radius = (next.z - run.z) / 2
      return { x: run.to + direction * radius * Math.sin(angle),
        z: run.z + radius * (1 - Math.cos(angle)), yaw: direction * (Math.PI / 2 - angle) }
    }
  }
}

export function mulchSpread(progress, index) {
  return ease((progress - index * .075) / .46)
}
