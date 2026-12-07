/**
 * Shared tour builder & duration calculator for Burn and Compost pile tours.
 * Uses nearest-neighbour + 2-opt route optimization to eliminate long jumps.
 * Pure helper with no Three.js dependency so it is unit-testable.
 */

export const TOUR_WALK_SPEED = 6.0
export const TOUR_ACT_SEC = 0.8
export const TOUR_STOP_RADIUS = 1.8

function computeRouteStopDistance(route, startX, startZ, stopRadius = TOUR_STOP_RADIUS) {
  let curX = Number.isFinite(startX) ? startX : 0
  let curZ = Number.isFinite(startZ) ? startZ : 0
  let totalDist = 0

  for (let i = 0; i < route.length; i++) {
    const p = route[i]
    const dx = p.x - curX
    const dz = p.z - curZ
    const dist = Math.hypot(dx, dz)
    if (dist > stopRadius) {
      const walk = dist - stopRadius
      totalDist += walk
      const inv = 1 / dist
      curX = p.x - dx * inv * stopRadius
      curZ = p.z - dz * inv * stopRadius
    }
  }
  return totalDist
}

export function buildNearestNeighbourTour(piles, startX, startZ) {
  if (!Array.isArray(piles) || piles.length === 0) return []
  const remaining = piles.map((p) => ({
    id: p.id,
    x: p.x,
    z: p.z,
    scale: p.scale ?? 1.0,
    label: p.label ?? p.id
  }))
  const ordered = []
  let curX = Number.isFinite(startX) ? startX : 0
  let curZ = Number.isFinite(startZ) ? startZ : 0

  while (remaining.length > 0) {
    let bestIdx = 0
    let bestDistSq = Infinity
    for (let i = 0; i < remaining.length; i++) {
      const dx = remaining[i].x - curX
      const dz = remaining[i].z - curZ
      const dSq = dx * dx + dz * dz
      if (dSq < bestDistSq) {
        bestDistSq = dSq
        bestIdx = i
      }
    }
    const [next] = remaining.splice(bestIdx, 1)
    ordered.push({
      ...next,
      status: 'waiting',
      acted: false,
      actedAtMs: 0,
      sprayProgress: 0
    })
    curX = next.x
    curZ = next.z
  }

  // 2-opt local improvement to eliminate crossing/back-and-forth jumps
  let improved = true
  let bestDist = computeRouteStopDistance(ordered, startX, startZ)
  while (improved) {
    improved = false
    for (let i = 0; i < ordered.length - 1; i++) {
      for (let j = i + 1; j < ordered.length; j++) {
        const candidate = ordered.slice()
        const rev = candidate.slice(i, j + 1).reverse()
        candidate.splice(i, j - i + 1, ...rev)
        const candDist = computeRouteStopDistance(candidate, startX, startZ)
        if (candDist + 1e-6 < bestDist) {
          ordered.splice(0, ordered.length, ...candidate)
          bestDist = candDist
          improved = true
        }
      }
    }
  }

  if (ordered.length > 0) {
    ordered[0].status = 'walking'
  }
  return ordered
}

export function computeTourDurationSec(
  piles,
  startX,
  startZ,
  { speed = TOUR_WALK_SPEED, stopRadius = TOUR_STOP_RADIUS, actSec = TOUR_ACT_SEC } = {}
) {
  if (!Array.isArray(piles) || piles.length === 0) return 0
  const walkDist = computeRouteStopDistance(piles, startX, startZ, stopRadius)
  return walkDist / speed + piles.length * actSec
}

export function createEmptyTourState() {
  return {
    mode: null, // 'burn' | 'compost' | null
    active: false,
    piles: [],
    currentIndex: 0,
    phaseStartMs: 0,
    tourStartMs: 0,
    firstIgnitionMs: 0,
    farmerPos: [0, 0],
    handPos: [0, 1.0, 0],
    torchTip: [0, 1.0, 0],
    sprayOrigin: [0, 1.0, 0],
    isSpraying: false,
    currentPileId: null
  }
}
