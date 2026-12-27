import { STRAW_PILES_DATA } from '../config/strawData.js'
import { VILLAGE_COLLIDERS_LAYOUT } from './layout.js'
import { TREE_POSITIONS, TRUNK_RADII } from './trees.js'

export const FARMHOUSE = { minX: 12.5, maxX: 23.5, minZ: -16.5, maxZ: -7.5 }
export const TRACTOR = { minX: 6.5, maxX: 10.5, minZ: 12.5, maxZ: 16.5 }
export const PLAYER_RADIUS = .28
export const BALE_RADIUS = .735
export const BALE_COUNT = 6
export const baleSpawn = i => (i + .5) / BALE_COUNT * .32
export const pickupTime = i => .38 + i * (.30 / BALE_COUNT)

export function createBales() {
  return STRAW_PILES_DATA.slice(0, BALE_COUNT).map(({ x, z }) => ({
    x, z, radius: BALE_RADIUS, roll: 0, movable: true
  }))
}

// The same thresholds drive the visible straw, physics and loading sequence.
export function pileVisible(i, action, progress) {
  if (action === 'happy_seeder') return false // Loose straw has no solid pile collider.
  if (action !== 'bale_sell') return true
  return i < BALE_COUNT ? progress < baleSpawn(i) + .025 : progress <= .45
}

export function fieldAvailable(harvest, phase) {
  return harvest !== 'standing' && harvest !== 'harvesting' && phase !== 'sowing' && phase !== 'growing'
}

export function buildObstacles(treeCount, parked, pileMask, loose) {
  const r = PLAYER_RADIUS
  // Preserve the playable boundaries for the centre of the farmer.
  const obstacles = [
    { minX: -40, maxX: -37.5-r, minZ: -45, maxZ: 65 },
    { minX: 48+r, maxX: 51, minZ: -45, maxZ: 65 },
    { minX: -40, maxX: 51, minZ: -45, maxZ: -42-r },
    { minX: -40, maxX: 51, minZ: 62+r, maxZ: 65 },
    FARMHOUSE, ...VILLAGE_COLLIDERS_LAYOUT
  ]
  if (parked) obstacles.push(TRACTOR)
  for (const t of TREE_POSITIONS.slice(0, treeCount)) {
    obstacles.push({ x: t.x, z: t.z, radius: TRUNK_RADII[t.type] * t.s })
  }
  STRAW_PILES_DATA.forEach(({ x, z }, i) => {
    if (pileMask & (1 << i)) obstacles.push({ x, z, radius: 1.35 })
  })
  return obstacles.concat(loose)
}

export function overlaps(pos, obstacle, radius = PLAYER_RADIUS) {
  const x = obstacle.radius ? obstacle.x : Math.max(obstacle.minX, Math.min(pos.x, obstacle.maxX))
  const z = obstacle.radius ? obstacle.z : Math.max(obstacle.minZ, Math.min(pos.z, obstacle.maxZ))
  return (pos.x-x)**2 + (pos.z-z)**2 < (radius + (obstacle.radius || 0))**2
}
