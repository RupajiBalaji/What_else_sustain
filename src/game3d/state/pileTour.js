/**
 * Shared nearest-neighbour tour builder for Burn and Compost pile tours.
 * Pure helper with no Three.js dependency so it is unit-testable.
 */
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
      status: ordered.length === 0 ? 'walking' : 'waiting',
      acted: false,
      actedAtMs: 0,
      sprayProgress: 0
    })
    curX = next.x
    curZ = next.z
  }

  return ordered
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
