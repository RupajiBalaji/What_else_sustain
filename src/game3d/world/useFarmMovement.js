import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { STRAW_PILES_DATA } from '../config/strawData'
import { integratePlayerPosition } from '../utils/movement'
import { buildObstacles, fieldAvailable, overlaps, pickupTime, pileVisible, PLAYER_RADIUS } from './farmObstacles'
import { loadRapier, createMovementWorld } from './rapierMovement'

export function useFarmMovement({ interactive = true, treeCount, harvestState, seasonPhase, activeAlternative, alternativeProgress, bales }) {
  const [engine, setEngine] = useState(null)
  const world = useRef(null)
  const progress = alternativeProgress || 0
  const parked = activeAlternative !== 'happy_seeder'
  let pileMask = 0
  let looseMask = 0
  if (fieldAvailable(harvestState, seasonPhase)) {
    for (let i = 0; i < STRAW_PILES_DATA.length; i++) {
      if (pileVisible(i, activeAlternative, progress)) pileMask |= 1 << i
      else if (bales[i] && progress < pickupTime(i)) looseMask |= 1 << i
    }
  }
  const obstacles = useMemo(() => buildObstacles(treeCount, parked, pileMask,
    bales.filter((_, i) => looseMask & (1 << i))), [treeCount, parked, pileMask, looseMask, bales])

  useEffect(() => {
    if (!interactive) return
    let mounted = true
    loadRapier().then(module => {
      if (mounted) setEngine(module)
    }).catch(() => {
      // Keep the existing sub-stepped collision fallback on devices without WASM.
    })
    return () => { mounted = false }
  }, [interactive])

  useLayoutEffect(() => {
    if (!engine) return
    const simulation = createMovementWorld(engine, obstacles, PLAYER_RADIUS)
    world.current = simulation
    return () => {
      world.current = null
      simulation.dispose()
    }
  }, [engine, obstacles])

  return useMemo(() => {
    const blocked = pos => obstacles.some(o => overlaps(pos, o))
    return {
      blocked,
      ready: () => Boolean(world.current),
      move(pos, velocity, dt) {
        if (!world.current) return integratePlayerPosition(pos, velocity, dt, blocked)
        const { x, z } = pos
        world.current.move(pos, velocity, dt)
        return { newPos: pos, displacement: Math.hypot(pos.x-x, pos.z-z), clampedDelta: Math.min(dt, .1) }
      }
    }
  }, [obstacles])
}
