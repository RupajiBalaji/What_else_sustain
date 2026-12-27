// Shared cultivated footprint in world coordinates. Eight adjoining swaths.
export const field = { west: -30, east: 2, south: 5, north: 36 }
export const clamp = n => Math.min(1, Math.max(0, n))
export const ease = t => clamp(t) ** 2 * (3 - 2 * clamp(t))
const passCount = 8
const hitch = 2.6
const width = (field.north - field.south) / passCount
const radius = width / 2
const length = field.east - field.west
const arc = Math.PI * radius
const stride = length + arc + 2 * hitch
const distance = stride * (passCount - 1) + length
// Leave the final 6% of the time lapse for germination.
export const drillEnd = .94
export const discOffsets = Array.from({length: 10}, (_, i) => (i - 4.5) * width / 10)
export const runs = Array.from({length: passCount}, (_, i) => {
  const direction = i % 2 ? 1 : -1
  const x = (i % 2 ? field.west : field.east) + direction * hitch
  return {
    x, to: x + length * direction, z: field.south + (i + .5) * width,
    start: drillEnd * (i * stride / distance), end: drillEnd * ((i * stride + length) / distance)
  }
})
export const discStart = run => run.x - Math.sign(run.to - run.x) * hitch
export const trailLength = (run, p) => (run.to - run.x) * clamp((p - run.start) / (run.end - run.start)) || 0
export const seederDistance = p => distance * clamp(p / drillEnd)

// Measure drilled ground only. The tractor travels farther during headland turns.
export function seederCoverage(progress) {
  let pass = 1
  let planted = 0
  for (const [i, run] of runs.entries()) {
    if (progress < run.start) break
    pass = i + 1
    planted += Math.abs(trailLength(run, progress))
  }
  const percent = Math.floor(100 * planted / (length * runs.length))
  return { pass, total: runs.length, percent }
}

export function seederPose(p) {
  for (const [index, run] of runs.entries()) {
    const direction = Math.sign(run.to - run.x)
    if (p <= run.end || index === runs.length - 1) {
      return { x: run.x + trailLength(run, p), z: run.z, yaw: direction * Math.PI / 2 }
    }
    const next = runs[index + 1]
    if (p < next.start) {
      // Turn outside the plot, then drive in until the trailing discs reach the edge.
      const d = (p - run.end) / (next.start - run.end) * (arc + 2 * hitch)
      const angle = Math.min(Math.PI, d / radius)
      return { x: run.to + direction * (radius * Math.sin(angle) - Math.max(0, d - arc)),
        z: run.z + radius * (1 - Math.cos(angle)), yaw: direction * (Math.PI / 2 - angle) }
    }
  }
}

export function seedGrowth(progress, planted) {
  return ease((progress - planted) / (1 - drillEnd))
}

export function mulchSpread(progress, index) {
  return ease((progress - index * .075) / .46)
}
