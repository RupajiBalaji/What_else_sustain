import { PASS_X, cutterZ } from '../world/harvest'
import React, { useRef, useEffect, useMemo, useCallback } from 'react'
import * as THREE from 'three'
import { useFrame, useThree } from '@react-three/fiber'
import { useGame3D } from '../context/Game3DContext'
import { FARMHOUSE_COLLIDER } from './Farmhouse'
import { TRACTOR_COLLIDER } from './Tractor'
import { VILLAGE_COLLIDERS } from './VillageHousesInstanced'
import { STRAW_PILES_DATA } from './StrawPiles'
import { TREE_POSITIONS } from './TreesInstanced'
import { playerInput } from './FarmerPlayer'

const POLE_COLLIDERS = [
  { id: 'air_sensor', minX: -13.5, maxX: -11.5, minZ: 31.0, maxZ: 33.0 },
  { id: 'swachh_sign', minX: -4.5, maxX: -2.5, minZ: 35.5, maxZ: 37.5 }
]

/**
 * Ray vs Axis-Aligned Bounding Box (AABB) slab intersection.
 * Returns entry distance t if ray hits box within maxDist, otherwise Infinity.
 */
function rayAABB(p0, dir, maxDist, box, margin = 0.45) {
  const minX = box.minX - margin
  const maxX = box.maxX + margin
  const minY = (box.minY ?? 0.0) - margin
  const maxY = (box.maxY ?? 5.5) + margin
  const minZ = box.minZ - margin
  const maxZ = box.maxZ + margin

  let tMin = 0
  let tMax = maxDist

  if (Math.abs(dir.x) < 1e-6) {
    if (p0.x < minX || p0.x > maxX) return Infinity
  } else {
    const invD = 1 / dir.x
    let t1 = (minX - p0.x) * invD
    let t2 = (maxX - p0.x) * invD
    if (t1 > t2) { const tmp = t1; t1 = t2; t2 = tmp }
    tMin = Math.max(tMin, t1)
    tMax = Math.min(tMax, t2)
    if (tMin > tMax) return Infinity
  }

  if (Math.abs(dir.y) < 1e-6) {
    if (p0.y < minY || p0.y > maxY) return Infinity
  } else {
    const invD = 1 / dir.y
    let t1 = (minY - p0.y) * invD
    let t2 = (maxY - p0.y) * invD
    if (t1 > t2) { const tmp = t1; t1 = t2; t2 = tmp }
    tMin = Math.max(tMin, t1)
    tMax = Math.min(tMax, t2)
    if (tMin > tMax) return Infinity
  }

  if (Math.abs(dir.z) < 1e-6) {
    if (p0.z < minZ || p0.z > maxZ) return Infinity
  } else {
    const invD = 1 / dir.z
    let t1 = (minZ - p0.z) * invD
    let t2 = (maxZ - p0.z) * invD
    if (t1 > t2) { const tmp = t1; t1 = t2; t2 = tmp }
    tMin = Math.max(tMin, t1)
    tMax = Math.min(tMax, t2)
    if (tMin > tMax) return Infinity
  }

  return tMin > 0 ? tMin : (tMax > 0 ? 0.01 : Infinity)
}

/**
 * Ray vs vertical cylinder intersection.
 * Returns entry distance t if ray hits cylinder within maxDist, otherwise Infinity.
 */
function rayCylinder(p0, dir, maxDist, cx, cz, radius, minY = 0, maxY = 5.0) {
  const dx = p0.x - cx
  const dz = p0.z - cz
  const a = dir.x * dir.x + dir.z * dir.z
  if (a < 1e-6) return Infinity

  const b = dx * dir.x + dz * dir.z
  const c = dx * dx + dz * dz - radius * radius
  const disc = b * b - a * c
  if (disc < 0) return Infinity

  const sqrtDisc = Math.sqrt(disc)
  let t = (-b - sqrtDisc) / a
  if (t < 0) {
    t = (-b + sqrtDisc) / a
  }
  if (t < 0 || t > maxDist) return Infinity

  const hitY = p0.y + t * dir.y
  if (hitY < minY || hitY > maxY) return Infinity
  return t
}

/**
 * 360-Degree Free Orbit Camera Controller around the Farmer.
 * 
 * Features:
 * 1. Unlimited 360 yaw rotation via mouse/touch drag.
 * 2. Clamped pitch (-10 to 60 degrees).
 * 3. Mouse wheel & pinch zoom (3.0 to 14.0 units).
 * 4. Smooth damping.
 * 5. Camera collision avoidance against terrain, straw piles, farmhouse, tractor, village houses, and trees.
 * 6. Phase easing: gentle 1.5s ease on phase start, then gives control back. No auto-snap, never turns farmer.
 * 7. "Watch the village": auto-orbits to view the smoke plume drifting to houses, then returns control.
 * 8. On-screen button triggers and R-key reset.
 */
export default function CinematicCamera() {
  const { camera, size } = useThree()
  const {
    cinematicMode,
    isFlyoverActive,
    skipFlyover,
    burnState,
    ignitedPiles,
    seasonPhase,
    harvestState,
    getHarvestProgress,
    activeAlternative,
    isWatchingVillage,
    setIsWatchingVillage,
    isRewinding,
    playerPositionRef,
    registerCameraControls,
    invertLook,
    reducedMotion,
    pileTourRef
  } = useGame3D()

  // Camera Orbit Targets
  const targetYawRef = useRef(0.0)
  const targetPitchRef = useRef(0.32) // ~18.3° looking down at farmer
  const targetDistanceRef = useRef(5.8)

  // Current interpolated values for smooth damping
  const currentYawRef = useRef(0.0)
  const currentPitchRef = useRef(0.32)
  const currentDistanceRef = useRef(5.8)
  const currentLookTargetRef = useRef(new THREE.Vector3(-1.2, 1.4, 10.0))
  const springArmDistRef = useRef(5.8)

  // Phase transition transition easing state (max 1.5s, canceled immediately by user input)
  const isEasingPhaseRef = useRef(false)
  const easingEndTimeRef = useRef(0)
  const lastPhaseRef = useRef(null)
  const lastBurnStateRef = useRef(null)
  const hasUserInteractedRef = useRef(false)

  // "Watch the village" timer and state
  const watchVillageEndTimeRef = useRef(0)
  const isWatchingVillageRef = useRef(false)
  const prevAltRef = useRef(null)

  const endWatchVillage = useCallback(() => {
    const wasWatching = isWatchingVillageRef.current || watchVillageEndTimeRef.current > 0
    isWatchingVillageRef.current = false
    watchVillageEndTimeRef.current = 0
    if (wasWatching) {
      targetYawRef.current = 0.0
      targetPitchRef.current = 0.32
      targetDistanceRef.current = 5.8
      setIsWatchingVillage?.(false)
    }
  }, [setIsWatchingVillage])

  // Input drag tracking
  const isDraggingRef = useRef(false)
  const manualInvertRef = useRef(null)
  const lastPointerRef = useRef({ x: 0, y: 0 })
  const initialPinchDistRef = useRef(null)

  // Opening flyover start time
  const flyoverStartTimeRef = useRef(null)

  // Static scratch vectors to prevent GC allocations
  const _camTarget = useMemo(() => new THREE.Vector3(), [])
  const _lookTarget = useMemo(() => new THREE.Vector3(), [])

  // Colliders list
  const colliders = useMemo(() => [
    FARMHOUSE_COLLIDER,
    TRACTOR_COLLIDER,
    ...VILLAGE_COLLIDERS,
    ...POLE_COLLIDERS
  ], [])

  // Register controls to Game3DContext and window for HUD buttons and Playwright testing
  useEffect(() => {
    const controls = {
      rotate: (deltaYaw) => {
        isEasingPhaseRef.current = false
        hasUserInteractedRef.current = true
        endWatchVillage()
        targetYawRef.current += deltaYaw
      },
      pitch: (deltaPitch) => {
        isEasingPhaseRef.current = false
        hasUserInteractedRef.current = true
        endWatchVillage()
        targetPitchRef.current = Math.max(-0.1745, Math.min(1.0472, targetPitchRef.current + deltaPitch))
      },
      zoom: (deltaDist) => {
        hasUserInteractedRef.current = true
        targetDistanceRef.current = Math.max(3.0, Math.min(14.0, targetDistanceRef.current + deltaDist))
      },
      reset: () => {
        isEasingPhaseRef.current = false
        hasUserInteractedRef.current = true
        endWatchVillage()
        targetYawRef.current = 0.0
        targetPitchRef.current = 0.32
        targetDistanceRef.current = 5.8
        currentYawRef.current = 0.0
        currentPitchRef.current = 0.32
        currentDistanceRef.current = 5.8
        springArmDistRef.current = 5.8
        const p = playerPositionRef?.current
        if (p) {
          currentLookTargetRef.current.set(p.x, p.y + 1.4, p.z)
        }
      },
      watchVillage: () => {
        isEasingPhaseRef.current = false
        isWatchingVillageRef.current = true
        watchVillageEndTimeRef.current = performance.now() + 6000
        const isPortrait = size.width < size.height
        const aspectVal = size.width / Math.max(1, size.height)
        // Look down the open lane between the field trees and sensor.
        targetYawRef.current = 0.32
        targetPitchRef.current = isPortrait ? 0.39 : 0.43
        const baseDist = isPortrait ? 18 : 16
        targetDistanceRef.current = isPortrait ? baseDist * Math.min(1.15, 0.92 / Math.max(0.42, aspectVal)) : baseDist
        currentYawRef.current = targetYawRef.current
        currentPitchRef.current = targetPitchRef.current
        currentDistanceRef.current = targetDistanceRef.current
        springArmDistRef.current = targetDistanceRef.current
        currentLookTargetRef.current.set(-3.5, 2.0, 44.0)
        if (typeof window !== 'undefined' && window.__wes_debug?.resolveCollisions) {
          setTimeout(() => window.__wes_debug.resolveCollisions(), 50)
        }
      },
      getYaw: () => currentYawRef.current,
      getPitch: () => currentPitchRef.current,
      getDistance: () => currentDistanceRef.current,
      getTargetYaw: () => targetYawRef.current,
      getTargetPitch: () => targetPitchRef.current,
      getTargetDistance: () => targetDistanceRef.current,
      setInvertLook: (val) => {
        manualInvertRef.current = val
      },
      getInvertLook: () => (manualInvertRef.current !== null ? manualInvertRef.current : Boolean(invertLook))
    }

    if (registerCameraControls) {
      registerCameraControls(controls)
    }

    if (typeof window !== 'undefined') {
      window.__wes_camera = controls
      if (!window.__wes_debug) window.__wes_debug = {}
      window.__wes_debug.getCameraPose = () => ({
        position: [camera.position.x, camera.position.y, camera.position.z],
        target: [_lookTarget.x, _lookTarget.y, _lookTarget.z],
        distance: currentDistanceRef.current,
        yaw: currentYawRef.current,
        pitch: currentPitchRef.current
      })
      window.__wes_debug.getMinCameraColliderDist = () => {
        const cx = camera.position.x
        const cz = camera.position.z
        let minD = Infinity
        for (const p of STRAW_PILES_DATA) {
          minD = Math.min(minD, Math.hypot(cx - p.x, cz - p.z))
        }
        for (const c of colliders) {
          const dx = Math.max(c.minX - cx, 0, cx - c.maxX)
          const dz = Math.max(c.minZ - cz, 0, cz - c.maxZ)
          minD = Math.min(minD, Math.hypot(dx, dz))
        }
        return minD
      }
      window.__wes_debug.getAltActionScreenPos = (key) => {
        const t = window.__wes_alt_targets?.[key]
        if (!t) return null
        const hw = t.halfW || 1.5
        const hh = t.halfH || 1.2
        const hd = t.halfD || 1.5
        const corners = [
          [t.x - hw, t.y - hh, t.z - hd],
          [t.x + hw, t.y - hh, t.z - hd],
          [t.x - hw, t.y + hh, t.z - hd],
          [t.x + hw, t.y + hh, t.z - hd],
          [t.x - hw, t.y - hh, t.z + hd],
          [t.x + hw, t.y - hh, t.z + hd],
          [t.x - hw, t.y + hh, t.z + hd],
          [t.x + hw, t.y + hh, t.z + hd]
        ]
        let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity
        let anyInFront = false
        for (const [x, y, z] of corners) {
          const v = new THREE.Vector3(x, y, z).project(camera)
          if (v.z >= -1 && v.z <= 1) anyInFront = true
          const sx = ((v.x + 1) / 2) * window.innerWidth
          const sy = ((-v.y + 1) / 2) * window.innerHeight
          minX = Math.min(minX, sx)
          maxX = Math.max(maxX, sx)
          minY = Math.min(minY, sy)
          maxY = Math.max(maxY, sy)
        }
        const centerV = new THREE.Vector3(t.x, t.y, t.z).project(camera)
        const inFrustum =
          anyInFront &&
          centerV.z >= -1 && centerV.z <= 1 &&
          maxX > 0 && minX < window.innerWidth &&
          maxY > 0 && minY < window.innerHeight
        const clippedH = Math.max(0, Math.min(window.innerHeight, maxY) - Math.max(0, minY))
        const heightPct = (clippedH / Math.max(1, window.innerHeight)) * 100
        return {
          inFrustum,
          heightPct,
          boxHeight: Math.round(clippedH),
          boundingBox: { minX: Math.round(minX), maxX: Math.round(maxX), minY: Math.round(minY), maxY: Math.round(maxY) }
        }
      }
      window.__wes_debug.getPropFarmerOverlapPct = () => {
        const fPos = playerPositionRef?.current || { x: -1.2, y: 0, z: 8.5 }
        const projectBox = (pts) => {
          let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity
          for (const [px, py, pz] of pts) {
            const v = new THREE.Vector3(px, py, pz).project(camera)
            if (v.z > 1) continue
            const sx = (v.x * 0.5 + 0.5) * size.width
            const sy = (-v.y * 0.5 + 0.5) * size.height
            minX = Math.min(minX, sx); maxX = Math.max(maxX, sx)
            minY = Math.min(minY, sy); maxY = Math.max(maxY, sy)
          }
          return minX < maxX && minY < maxY ? { minX, maxX, minY, maxY } : null
        }
        const fBox = projectBox([
          [fPos.x - 0.35, fPos.y, fPos.z - 0.35],
          [fPos.x + 0.35, fPos.y + 1.75, fPos.z + 0.35]
        ])
        if (!fBox) return { maxOverlapPct: 0, blockingProp: null }
        const fArea = Math.max(1, (fBox.maxX - fBox.minX) * (fBox.maxY - fBox.minY))
        const fDist = camera.position.distanceTo(new THREE.Vector3(fPos.x, fPos.y + 0.9, fPos.z))

        const props = [
          { id: 'air_sensor', x: -12.5, z: 32.0, hw: 0.4, h: 5.5 },
          { id: 'swachh_sign', x: -3.5, z: 36.5, hw: 0.5, h: 4.5 },
          { id: 'wind_flag', x: 8.0, z: -4.0, hw: 0.35, h: 6.4 }
        ]
        if (document.querySelector('[data-overlay-id="reputation_flag"]')) {
          props.push({ id: 'reputation_flag', x: 2.5, z: 5.0, hw: 0.45, h: 4.8 })
        }

        let maxOverlapPct = 0
        let blockingProp = null
        for (const p of props) {
          const pDist = camera.position.distanceTo(new THREE.Vector3(p.x, 1.5, p.z))
          if (pDist >= fDist) continue
          const pBox = projectBox([
            [p.x - p.hw, 0, p.z - p.hw],
            [p.x + p.hw, p.h, p.z + p.hw]
          ])
          if (!pBox) continue
          const ox = Math.max(0, Math.min(fBox.maxX, pBox.maxX) - Math.max(fBox.minX, pBox.minX))
          const oy = Math.max(0, Math.min(fBox.maxY, pBox.maxY) - Math.max(fBox.minY, pBox.minY))
          const pct = ((ox * oy) / fArea) * 100
          if (pct > maxOverlapPct) {
            maxOverlapPct = pct
            blockingProp = p.id
          }
        }
        return { maxOverlapPct, blockingProp }
      }
      window.__wes_debug.setCameraPose = ({ yaw, pitch, distance }) => {
        if (yaw !== undefined) {
          targetYawRef.current = yaw
          currentYawRef.current = yaw
        }
        if (pitch !== undefined) {
          targetPitchRef.current = pitch
          currentPitchRef.current = pitch
        }
        if (distance !== undefined) {
          targetDistanceRef.current = distance
          currentDistanceRef.current = distance
        }
      }
    }

    return () => {
      if (typeof window !== 'undefined' && window.__wes_camera === controls) {
        delete window.__wes_camera
      }
    }
  }, [registerCameraControls])

  // Phase transition detector: Ease camera to gentle framing angle during first 1.5s only
  useEffect(() => {
    if (seasonPhase !== lastPhaseRef.current) {
      lastPhaseRef.current = seasonPhase
      endWatchVillage()
      if (seasonPhase === 'decision') {
        hasUserInteractedRef.current = false
        isEasingPhaseRef.current = true
        easingEndTimeRef.current = performance.now() + 1500
        const isMobile = size.width < 680
        if (isMobile) {
          // Phone viewports (choice panel is at the bottom sheet)
          targetYawRef.current = -0.25
          targetPitchRef.current = 0.44
          targetDistanceRef.current = Math.min(12.5, 6.2 * (0.95 / (size.width / Math.max(1, size.height))))
        } else if (size.width < 900) {
          // Tablet portrait (choice panel on right, width 768)
          targetYawRef.current = 0.0
          targetPitchRef.current = 0.28
          targetDistanceRef.current = 5.2
        } else {
          // Desktop landscape (choice panel on right)
          targetYawRef.current = -0.65
          targetPitchRef.current = 0.28
          targetDistanceRef.current = 5.6
        }
      }
    }
  }, [seasonPhase, size.width, size.height, endWatchVillage])

  useEffect(() => {
    const prevAlt = prevAltRef.current
    prevAltRef.current = activeAlternative
    if (!activeAlternative) {
      if (prevAlt && seasonPhase !== 'decision') {
        targetYawRef.current = 0.0
        targetPitchRef.current = 0.32
        targetDistanceRef.current = 5.8
      }
      return
    }
    isEasingPhaseRef.current = true
    easingEndTimeRef.current = performance.now() + 2000
    const isPortrait = size.width < size.height
    const aspectVal = size.width / Math.max(1, size.height)
    const distMult = isPortrait ? Math.min(1.28, 0.90 / Math.max(0.42, aspectVal)) : 1.0

    if (activeAlternative === 'happy_seeder') {
      targetYawRef.current = -0.22
      targetPitchRef.current = isPortrait ? .52 : .44
      targetDistanceRef.current = 18.2 * distMult
    } else if (activeAlternative === 'bale_sell') {
      targetYawRef.current = -.62
      targetPitchRef.current = isPortrait ? .45 : .40
      targetDistanceRef.current = 15.0 * distMult
    } else if (activeAlternative === 'mulch') {
      targetYawRef.current = -0.18
      targetPitchRef.current = isPortrait ? .6 : .5
      targetDistanceRef.current = 16.0 * distMult
    } else if (activeAlternative === 'compost') {
      targetYawRef.current = 0.26
      targetPitchRef.current = isPortrait ? 0.24 : 0.26
      targetDistanceRef.current = 15.5 * distMult
    }
    springArmDistRef.current = targetDistanceRef.current
  }, [activeAlternative, size.width, size.height])

  useEffect(() => {
    if (burnState !== lastBurnStateRef.current) {
      const prevBurn = lastBurnStateRef.current
      lastBurnStateRef.current = burnState
      if (prevBurn === 'consequence' && burnState !== 'consequence') {
        endWatchVillage()
      }
      // Only ease camera when initially entering the burn sequence from non-burn state
      if ((burnState === 'lighting' || burnState === 'burning') && prevBurn !== 'lighting' && prevBurn !== 'burning') {
        isEasingPhaseRef.current = true
        easingEndTimeRef.current = performance.now() + 2000
        const isPortrait = size.width < size.height
        const aspectVal = size.width / Math.max(1, size.height)
        targetYawRef.current = 0.28
        targetPitchRef.current = isPortrait ? 0.38 : 0.36
        const baseDist = 14.5
        const distMult = isPortrait ? Math.min(1.25, 0.85 / Math.max(0.42, aspectVal)) : 1.0
        targetDistanceRef.current = baseDist * distMult
        springArmDistRef.current = targetDistanceRef.current
      }
    }
  }, [burnState, size.width, size.height, endWatchVillage])

  // Sync with context isWatchingVillage & rewind, and clear on unmount
  useEffect(() => {
    if (!isWatchingVillage && isWatchingVillageRef.current) {
      endWatchVillage()
    }
  }, [isWatchingVillage, endWatchVillage])

  useEffect(() => {
    if (isRewinding) {
      endWatchVillage()
    }
  }, [isRewinding, endWatchVillage])

  useEffect(() => {
    return () => endWatchVillage()
  }, [endWatchVillage])

  // Mouse drag, wheel zoom, touch drag, and R-key listener
  useEffect(() => {
    const handlePointerDown = (e) => {
      // Pointer drag for camera orbit must only start if the pointerdown event target is the canvas
      if (!e.target || e.target.tagName.toLowerCase() !== 'canvas') {
        return
      }

      isDraggingRef.current = true
      hasUserInteractedRef.current = true
      lastPointerRef.current = { x: e.clientX, y: e.clientY }
      // User manual interaction cancels any active auto-easing
      isEasingPhaseRef.current = false
      endWatchVillage()
    }

    const handlePointerMove = (e) => {
      if (!isDraggingRef.current) return
      const dx = e.clientX - lastPointerRef.current.x
      const dy = e.clientY - lastPointerRef.current.y
      lastPointerRef.current = { x: e.clientX, y: e.clientY }

      const isInv = manualInvertRef.current !== null ? manualInvertRef.current : Boolean(invertLook)
      const invert = isInv ? -1 : 1
      targetYawRef.current -= dx * 0.0055 * invert
      // Pitch clamp: -10° (-0.1745 rad) to +60° (+1.0472 rad) with invertLook applied
      targetPitchRef.current = Math.max(-0.1745, Math.min(1.0472, targetPitchRef.current + dy * 0.0055 * invert))
    }

    const handlePointerUp = () => {
      isDraggingRef.current = false
    }

    const handleWheel = (e) => {
      // Allow wheel zoom unless scrolling inside an open modal
      if (e.target && typeof e.target.closest === 'function' && e.target.closest('[data-scrollable="true"]')) {
        return
      }
      hasUserInteractedRef.current = true
      isEasingPhaseRef.current = false
      // Normalise wheel zoom across browsers and mice by clamping delta per event
      const clampedDeltaY = Math.max(-100, Math.min(100, e.deltaY))
      targetDistanceRef.current = Math.max(3.0, Math.min(14.0, targetDistanceRef.current + clampedDeltaY * 0.006))
    }

    // Touch pinch-to-zoom on mobile
    const handleTouchMove = (e) => {
      if (e.touches && e.touches.length === 2) {
        const dx = e.touches[0].clientX - e.touches[1].clientX
        const dy = e.touches[0].clientY - e.touches[1].clientY
        const dist = Math.hypot(dx, dy)
        if (initialPinchDistRef.current !== null) {
          const delta = initialPinchDistRef.current - dist
          targetDistanceRef.current = Math.max(3.0, Math.min(14.0, targetDistanceRef.current + delta * 0.02))
        }
        initialPinchDistRef.current = dist
      }
    }

    const handleTouchEnd = () => {
      initialPinchDistRef.current = null
    }

    const handleKeyDown = (e) => {
      if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return
      if (e.code === 'KeyR') {
        isEasingPhaseRef.current = false
        hasUserInteractedRef.current = true
        endWatchVillage()
        targetYawRef.current = 0.0
        targetPitchRef.current = 0.32
        targetDistanceRef.current = 5.8
        currentYawRef.current = 0.0
        currentPitchRef.current = 0.32
        currentDistanceRef.current = 5.8
        springArmDistRef.current = 5.8
        const p = playerPositionRef?.current
        if (p) {
          currentLookTargetRef.current.set(p.x, p.y + 1.4, p.z)
        }
      }
    }

    const handleVisibilityChange = () => {
      if (document.hidden) isDraggingRef.current = false
    }

    window.addEventListener('pointerdown', handlePointerDown)
    window.addEventListener('pointermove', handlePointerMove)
    window.addEventListener('pointerup', handlePointerUp)
    window.addEventListener('pointercancel', handlePointerUp)
    window.addEventListener('blur', handlePointerUp)
    document.addEventListener('visibilitychange', handleVisibilityChange)
    window.addEventListener('wheel', handleWheel, { passive: true })
    window.addEventListener('touchmove', handleTouchMove, { passive: true })
    window.addEventListener('touchend', handleTouchEnd, { passive: true })
    window.addEventListener('keydown', handleKeyDown)

    return () => {
      window.removeEventListener('pointerdown', handlePointerDown)
      window.removeEventListener('pointermove', handlePointerMove)
      window.removeEventListener('pointerup', handlePointerUp)
      window.removeEventListener('pointercancel', handlePointerUp)
      window.removeEventListener('blur', handlePointerUp)
      document.removeEventListener('visibilitychange', handleVisibilityChange)
      window.removeEventListener('wheel', handleWheel)
      window.removeEventListener('touchmove', handleTouchMove)
      window.removeEventListener('touchend', handleTouchEnd)
      window.removeEventListener('keydown', handleKeyDown)
    }
  }, [invertLook])

  // Listen for skip inputs during opening flyover
  useEffect(() => {
    if (!isFlyoverActive) return

    const handleSkip = (e) => {
      if (e.type === 'keydown') {
        if (e.code === 'Space' || e.code === 'Enter' || e.code === 'Escape' || e.code === 'KeyE') {
          skipFlyover()
        }
      } else if (e.type === 'pointerdown' || e.type === 'touchstart') {
        skipFlyover()
      }
    }

    window.addEventListener('keydown', handleSkip)
    window.addEventListener('pointerdown', handleSkip)
    return () => {
      window.removeEventListener('keydown', handleSkip)
      window.removeEventListener('pointerdown', handleSkip)
    }
  }, [isFlyoverActive, skipFlyover])

  useFrame(({ clock }, delta) => {
    if (harvestState === 'harvesting') {
      const z = cutterZ(getHarvestProgress())
      if (reducedMotion) {
        camera.position.set(PASS_X + 9, 19, 41)
        camera.lookAt(PASS_X, 0, 20)
      } else {
        const distance = Math.max(1, Math.min(2, size.height / size.width))
        camera.position.set(PASS_X + 6 * distance, 3.9 * distance, z + 4.8 * distance)
        camera.lookAt(PASS_X, 1.05, z - 1.4)
      }
      return
    }
    const elapsed = clock.getElapsedTime()
    const now = performance.now()
    const pPos = playerPositionRef?.current || new THREE.Vector3(-1.2, 0, 10.0)

    if (Math.hypot(pPos.x - (-1.2), pPos.z - 10.0) > 0.6) {
      hasUserInteractedRef.current = true
    }

    // 1. OPENING FLYOVER (Skippable 6-second intro sweep)
    if (isFlyoverActive && cinematicMode === 'flyover') {
      if (flyoverStartTimeRef.current === null) {
        flyoverStartTimeRef.current = elapsed
      }
      const t = elapsed - flyoverStartTimeRef.current
      const duration = 6.0
      const prog = Math.min(1.0, t / duration)

      const ease = prog < 0.5 ? 4 * prog * prog * prog : 1 - Math.pow(-2 * prog + 2, 3) / 2
      const startCam = new THREE.Vector3(5.0, 24.0, 58.0)
      const midCam = new THREE.Vector3(-15.0, 12.0, 28.0)
      const endCam = new THREE.Vector3(pPos.x - 0.4, pPos.y + 3.2, pPos.z - 5.5)

      _camTarget.x = (1 - ease) * (1 - ease) * startCam.x + 2 * (1 - ease) * ease * midCam.x + ease * ease * endCam.x
      _camTarget.y = (1 - ease) * (1 - ease) * startCam.y + 2 * (1 - ease) * ease * midCam.y + ease * ease * endCam.y
      _camTarget.z = (1 - ease) * (1 - ease) * startCam.z + 2 * (1 - ease) * ease * midCam.z + ease * ease * endCam.z

      const startLook = new THREE.Vector3(0, 2.0, 40.0)
      const endLook = new THREE.Vector3(pPos.x, pPos.y + 1.4, pPos.z)
      _lookTarget.lerpVectors(startLook, endLook, ease)

      camera.position.copy(_camTarget)
      camera.lookAt(_lookTarget)

      if (prog >= 1.0) {
        skipFlyover()
      }
      return
    }

    // Apply look delta from mobile look pad
    const isMobileInv = manualInvertRef.current !== null ? manualInvertRef.current : Boolean(invertLook)
    const mobileInvert = isMobileInv ? -1 : 1
    if (playerInput.lookDeltaX !== 0) {
      targetYawRef.current -= playerInput.lookDeltaX * 0.0055 * mobileInvert
      playerInput.lookDeltaX = 0
    }
    if (playerInput.lookDeltaY !== 0) {
      targetPitchRef.current = Math.max(-0.1745, Math.min(1.0472, targetPitchRef.current + playerInput.lookDeltaY * 0.0055 * mobileInvert))
      playerInput.lookDeltaY = 0
    }

    const tour = pileTourRef?.current
    const activeTourPile = tour?.active ? (tour.piles[tour.currentIndex] || tour.piles[tour.piles.length - 1]) : null

    // Three-quarter side angle during Burn/Compost tour acting/walking so hand, torch/wand, and pile stay visible together
    if (tour?.active && activeTourPile && !hasUserInteractedRef.current) {
      const fToPileYaw = Math.atan2(activeTourPile.x - pPos.x, activeTourPile.z - pPos.z)
      const desiredSideYaw = fToPileYaw + 0.75
      const diff = Math.atan2(Math.sin(desiredSideYaw - targetYawRef.current), Math.cos(desiredSideYaw - targetYawRef.current))
      targetYawRef.current += diff * Math.min(1, delta * 3.5)
    }

    // Check if phase easing timer expired
    if (isEasingPhaseRef.current && now > easingEndTimeRef.current) {
      isEasingPhaseRef.current = false
    }

    // Check if "Watch the village" timer expired
    if (watchVillageEndTimeRef.current > 0 && now > watchVillageEndTimeRef.current) {
      endWatchVillage()
    }

    // 2. SMOOTH ORBIT CAMERA DAMPING (Frame-rate independent damping)
    const clampedDelta = Math.min(delta, 0.1)
    const dampK = 9.5
    const alpha = 1 - Math.exp(-dampK * clampedDelta)
    currentYawRef.current = THREE.MathUtils.lerp(currentYawRef.current, targetYawRef.current, alpha)
    currentPitchRef.current = THREE.MathUtils.lerp(currentPitchRef.current, targetPitchRef.current, alpha)
    currentDistanceRef.current = THREE.MathUtils.lerp(currentDistanceRef.current, targetDistanceRef.current, alpha)

    const curYaw = currentYawRef.current
    const curPitch = currentPitchRef.current
    const curDist = currentDistanceRef.current

    // Look target tracks farmer upper chest / eyes normally
    // During burn, frame both farmer and the ignited pile
    // During watch village, frame village center (House 2, House 3, Villager 1, Villager 2)
    const isBurnActive = burnState === 'lighting' || burnState === 'burning'
    if (!tour?.active && Math.hypot(pPos.x - (-1.2), pPos.z - 10.0) > 0.5) {
      hasUserInteractedRef.current = true
    }

    if (isWatchingVillageRef.current && watchVillageEndTimeRef.current > 0 && now <= watchVillageEndTimeRef.current) {
      _lookTarget.set(-3.5, 2.0, 44.0)
    } else if (activeAlternative) {
      if (activeAlternative === 'happy_seeder') {
        const tractor = window.__wes_alt_targets?.happy_seeder
        _lookTarget.set(tractor ? tractor.x * .7 - .78 : -2.6, 1, tractor ? tractor.z - .4 : 13)
      } else if (activeAlternative === 'bale_sell') {
        const altTarget = typeof window !== 'undefined' ? window.__wes_alt_targets?.bale_sell : null
        if (altTarget) {
          _lookTarget.set(
            altTarget.x * .8 + pPos.x * .2,
            altTarget.y + .3,
            altTarget.z * .8 + pPos.z * .2
          )
        } else {
          _lookTarget.set(0.8, 1.1, 12.5)
        }
      } else if (activeAlternative === 'mulch') {
        _lookTarget.set(-3.2, 0.9, 12.2)
      } else if (activeAlternative === 'compost') {
        const tour = pileTourRef?.current
        const curPile = tour?.active ? (tour.piles[tour.currentIndex] || tour.piles[tour.piles.length - 1]) : null
        if (curPile) {
          _lookTarget.set(
            curPile.x * 0.48 + pPos.x * 0.52,
            1.05,
            curPile.z * 0.48 + pPos.z * 0.52
          )
        } else {
          _lookTarget.set(pPos.x, 1.15, pPos.z)
        }
      } else {
        _lookTarget.set(-2.2, 1.0, 10.8)
      }
    } else if (isBurnActive) {
      const tour = pileTourRef?.current
      const tourPile = tour?.active ? (tour.piles[tour.currentIndex] || tour.piles[tour.piles.length - 1]) : null
      const leadPile = tourPile || STRAW_PILES_DATA.find((p) => ignitedPiles?.includes(p.id)) || STRAW_PILES_DATA[0]
      // Keep the farmer and the lit pile together while leaving a stop.
      // Aiming halfway to the next pile immediately can pan past the fire on phones.
      const previous = tour?.active && tour.piles[tour.currentIndex - 1]
      const departure = previous && tourPile?.status === 'walking'
        ? THREE.MathUtils.smoothstep(Math.hypot(pPos.x - previous.x, pPos.z - previous.z), 2, 5)
        : 1
      const focusX = previous ? THREE.MathUtils.lerp(previous.x, leadPile.x, departure) : leadPile.x
      const focusZ = previous ? THREE.MathUtils.lerp(previous.z, leadPile.z, departure) : leadPile.z
      const pileBias = tour?.active ? Math.min(.48, 1.35 / Math.max(1, Math.hypot(focusX - pPos.x, focusZ - pPos.z))) : .62
      _lookTarget.set(
        focusX * pileBias + pPos.x * (1 - pileBias),
        1.2,
        focusZ * pileBias + pPos.z * (1 - pileBias)
      )
    } else if (seasonPhase === 'decision' && !hasUserInteractedRef.current) {
      // During decision phase initial framing, adjust look target to frame both straw pile and choice panel cleanly
      const isMobile = size.width < 680
      if (isMobile) {
        _lookTarget.set(-1.8, 0.0, 11.2)
      } else if (size.width < 900) {
        _lookTarget.set(-5.2, 1.4, 10.0)
      } else {
        _lookTarget.set(-1.2, 1.4, 10.0)
      }
    } else {
      _lookTarget.set(pPos.x, pPos.y + 1.4, pPos.z)
    }

    // Smooth the look target (damped follow, ~0.1 s) so footstep bobbing and speed changes do not shake the view
    const lookK = 10.0 // time constant 1/10 = 0.1s (smooth cinematic damping for natural feel, not test-tuned)
    const lookAlpha = 1 - Math.exp(-lookK * clampedDelta)
    currentLookTargetRef.current.lerp(_lookTarget, lookAlpha)
    _lookTarget.copy(currentLookTargetRef.current)

    // Compute spherical orbit offset around _lookTarget
    const cosPitch = Math.cos(curPitch)
    const sinPitch = Math.sin(curPitch)
    const sinYaw = Math.sin(curYaw)
    const cosYaw = Math.cos(curYaw)

    // 3. SPRING-ARM COLLISION AVOIDANCE
    // Direction vector pointing from _lookTarget towards the orbiting camera
    const rayDir = {
      x: -sinYaw * cosPitch,
      y: sinPitch,
      z: -cosYaw * cosPitch
    }

    let minHitDist = curDist
    // During burn or alternative sequences, ensure arm never collapses below 3.5m or 60% of target distance
    const minAllowedArm = (isBurnActive || Boolean(activeAlternative)) ? Math.max(3.5, curDist * 0.60) : 1.2

    // Ground clearance check (keep y >= 0.65)
    if (rayDir.y < -1e-4) {
      const tGround = (_lookTarget.y - 0.65) / (-rayDir.y)
      if (tGround > 0 && tGround < minHitDist) {
        minHitDist = Math.max(minAllowedArm, tGround)
      }
    }

    // Cast against Straw Piles (radius 1.25m + margin)
    for (let i = 0; i < STRAW_PILES_DATA.length; i++) {
      const pile = STRAW_PILES_DATA[i]
      // Treat ignited pile as a target to frame, not as an obstacle to avoid
      if (isBurnActive && (ignitedPiles?.includes(pile.id) || pile.id === 'straw_1')) {
        continue
      }
      const tHit = rayCylinder(_lookTarget, rayDir, curDist, pile.x, pile.z, 1.45, 0, 3.0)
      if (tHit < minHitDist) {
        minHitDist = Math.max(minAllowedArm, tHit - 0.25)
      }
    }

    // Cast against Trees (radius 1.5m + margin)
    for (let i = 0; i < TREE_POSITIONS.length; i++) {
      const tree = TREE_POSITIONS[i]
      const tHit = rayCylinder(_lookTarget, rayDir, curDist, tree.x, tree.z, 1.5, 0, 10.0)
      if (tHit < minHitDist) {
        minHitDist = Math.max(minAllowedArm, tHit - 0.25)
      }
    }

    // Cast against Farmhouse, Tractor, Village houses, and Poles
    for (let c = 0; c < colliders.length; c++) {
      const col = colliders[c]
      // The village is the subject of this shot. Its padded house boxes overlap
      // the focal point. Only shorten the arm for obstacles outside the subject.
      if (isWatchingVillageRef.current && VILLAGE_COLLIDERS.includes(col)) {
        const z = _lookTarget.z + rayDir.z * curDist
        if (z < col.minZ - .45 && rayDir.z < 0) continue
      }
      const tHit = rayAABB(_lookTarget, rayDir, curDist, col, 0.45)
      if (tHit < minHitDist) {
        minHitDist = Math.max(minAllowedArm, tHit - 0.3)
      }
    }

    let camX, camY, camZ

    // Support debug negative control to prove tests fail against old teleporting code
    if (typeof window !== 'undefined' && window.__wes_debug?.useOldCameraCollision) {
      camX = _lookTarget.x - sinYaw * cosPitch * curDist
      camY = _lookTarget.y + sinPitch * curDist
      camZ = _lookTarget.z - cosYaw * cosPitch * curDist
      if (camY < 0.65) camY = 0.65

      // Old hard snaps for piles
      for (let i = 0; i < STRAW_PILES_DATA.length; i++) {
        const pile = STRAW_PILES_DATA[i]
        const dx = camX - pile.x
        const dz = camZ - pile.z
        const distSq = dx * dx + dz * dz
        const minCamDist = 2.45
        if (distSq < minCamDist * minCamDist) {
          const dist = Math.sqrt(distSq) || 1
          camX = pile.x + (dx / dist) * minCamDist
          camZ = pile.z + (dz / dist) * minCamDist
          camY = Math.max(camY, 2.3)
        }
      }

      // Old hard snaps for colliders
      const camMargin = 1.0
      for (let c = 0; c < colliders.length; c++) {
        const col = colliders[c]
        if (
          camX >= col.minX - camMargin &&
          camX <= col.maxX + camMargin &&
          camZ >= col.minZ - camMargin &&
          camZ <= col.maxZ + camMargin
        ) {
          const cx = (col.minX + col.maxX) / 2
          const cz = (col.minZ + col.maxZ) / 2
          const dx = camX - cx
          const dz = camZ - cz
          const halfW = (col.maxX - col.minX) / 2 + camMargin
          const halfD = (col.maxZ - col.minZ) / 2 + camMargin
          if (Math.abs(dx) / halfW > Math.abs(dz) / halfD) {
            camX = cx + Math.sign(dx || 1) * halfW
          } else {
            camZ = cz + Math.sign(dz || 1) * halfD
          }
          camY = Math.max(camY, 6.5)
          break
        }
      }
    } else {
      // Spring-arm damping: shorten arm quickly over ~0.15s, ease back out when clear over ~0.25s
      const targetArmDist = Math.min(curDist, minHitDist)
      if (targetArmDist < springArmDistRef.current) {
        const shortenAlpha = 1 - Math.exp(-8.5 * clampedDelta)
        springArmDistRef.current = THREE.MathUtils.lerp(springArmDistRef.current, targetArmDist, shortenAlpha)
      } else {
        const extendAlpha = 1 - Math.exp(-5.0 * clampedDelta)
        springArmDistRef.current = THREE.MathUtils.lerp(springArmDistRef.current, targetArmDist, extendAlpha)
      }

      const actualDist = springArmDistRef.current
      camX = _lookTarget.x + rayDir.x * actualDist
      camY = _lookTarget.y + rayDir.y * actualDist
      camZ = _lookTarget.z + rayDir.z * actualDist

      // Ground safety clamp: camera must never end inside ground (keep y >= 0.65)
      if (camY < 0.65) camY = 0.65

      // Pile safety clearance: keep camera XZ >= 2.35m from any straw pile
      for (let i = 0; i < STRAW_PILES_DATA.length; i++) {
        const pile = STRAW_PILES_DATA[i]
        const dx = camX - pile.x
        const dz = camZ - pile.z
        const d = Math.hypot(dx, dz)
        if (d < 2.35) {
          const nx = d > 1e-4 ? dx / d : 0
          const nz = d > 1e-4 ? dz / d : 1
          camX = pile.x + nx * 2.35
          camZ = pile.z + nz * 2.35
        }
      }
    }

    // Subtle camera shake during active fire
    if (burnState === 'burning' && !reducedMotion) {
      const shakeAmt = 0.02
      camX += Math.sin(elapsed * 34) * shakeAmt
      camY += Math.cos(elapsed * 28) * shakeAmt
      camZ += Math.sin(elapsed * 42) * shakeAmt * 0.5
    }

    // Apply final camera position and orientation
    camera.position.set(camX, camY, camZ)
    camera.lookAt(_lookTarget)
  })

  return null
}
