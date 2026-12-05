import React, { useRef, useEffect } from 'react'
import * as THREE from 'three'
import { useFrame } from '@react-three/fiber'
import { useGame3D } from '../context/Game3DContext'
import { STRAW_PILES_DATA } from './StrawPiles'
import ModelWithFallback from '../assets/ModelLoader'

const BALE_CYL_GEO = new THREE.CylinderGeometry(0.7, 0.7, 1.4, 12)
const BALE_TORUS_GEO = new THREE.TorusGeometry(0.71, 0.02, 6, 16)
const BALE_BODY_MAT = new THREE.MeshStandardMaterial({ color: '#F5B041', roughness: 0.9 })
const BALE_STRAP_MAT = new THREE.MeshBasicMaterial({ color: '#212121' })
const DUST_GEO = new THREE.SphereGeometry(0.45, 8, 6)
const DUST_MAT = new THREE.MeshBasicMaterial({ color: '#D7CCC8', transparent: true, opacity: 0.45 })

const TARGET_PILES = STRAW_PILES_DATA.slice(0, 6)
const TOTAL_BALES = TARGET_PILES.length
const BALER_START = [2.0, 9.5]
const BALER_EXIT = [-26.0, 22.0]
const TRUCK_ROAD_START = [5.5, 4.0]
const TRUCK_LOADING_SPOT = [1.8, 12.2]
const TRUCK_DEPART_END = [3.2, 62.0]

// Default bed slots in truck-local space (overridden from bounding box once truck model mounts)
const DEFAULT_BED_SLOTS = [
  [-0.55, 1.15, -1.9],
  [0.55, 1.15, -1.9],
  [-0.55, 1.15, -0.5],
  [0.55, 1.15, -0.5],
  [-0.55, 2.0, -1.2],
  [0.55, 2.0, -1.2]
]

const _tempBox = new THREE.Box3()
const _tempSize = new THREE.Vector3()
const _tempCenter = new THREE.Vector3()
const _tempVec = new THREE.Vector3()

function ProceduralRoundBale({ scale = 1.0, isHigh }) {
  return (
    <group scale={scale}>
      <mesh dispose={null} rotation={[0, 0, Math.PI / 2]} position={[0, 0.65, 0]} castShadow={isHigh} receiveShadow={isHigh} geometry={BALE_CYL_GEO} material={BALE_BODY_MAT} />
      <mesh dispose={null} rotation={[0, 0, Math.PI / 2]} position={[-0.35, 0.65, 0]} geometry={BALE_TORUS_GEO} material={BALE_STRAP_MAT} />
      <mesh dispose={null} rotation={[0, 0, Math.PI / 2]} position={[0.35, 0.65, 0]} geometry={BALE_TORUS_GEO} material={BALE_STRAP_MAT} />
    </group>
  )
}

function RoundBale({ scale = 1.0, qualityConfig }) {
  const isHigh = qualityConfig.shadows
  return (
    <ModelWithFallback
      assetId="hay_bale"
      scale={scale}
      fallback={() => <ProceduralRoundBale scale={scale} isHigh={isHigh} />}
    />
  )
}

function ProceduralBaler({ isHigh }) {
  return (
    <>
      <mesh position={[0, 1.1, 0]} castShadow={isHigh}>
        <boxGeometry args={[2.0, 1.4, 2.8]} />
        <meshStandardMaterial color="#F57F17" roughness={0.4} />
      </mesh>
      <mesh position={[0, 0.45, 1.6]} rotation={[0, 0, Math.PI / 2]} castShadow={isHigh}>
        <cylinderGeometry args={[0.4, 0.4, 1.8, 10]} />
        <meshStandardMaterial color="#37474F" metalness={0.8} />
      </mesh>
      <mesh position={[-1.15, 0.65, -0.2]} rotation={[0, 0, Math.PI / 2]} castShadow={isHigh}>
        <cylinderGeometry args={[0.65, 0.65, 0.35, 10]} />
        <meshStandardMaterial color="#212121" />
      </mesh>
      <mesh position={[1.15, 0.65, -0.2]} rotation={[0, 0, Math.PI / 2]} castShadow={isHigh}>
        <cylinderGeometry args={[0.65, 0.65, 0.35, 10]} />
        <meshStandardMaterial color="#212121" />
      </mesh>
    </>
  )
}

// Empty flatbed truck (bales are mounted separately onto measured bed slots)
function ProceduralTruck({ isHigh }) {
  return (
    <>
      <mesh position={[0, 1.5, 2.2]} castShadow={isHigh}>
        <boxGeometry args={[2.2, 1.8, 1.8]} />
        <meshStandardMaterial color="#1565C0" roughness={0.4} />
      </mesh>
      <mesh position={[0, 1.7, 3.12]}>
        <planeGeometry args={[1.8, 0.8]} />
        <meshStandardMaterial color="#90CAF9" metalness={0.8} roughness={0.2} />
      </mesh>
      <mesh position={[0, 0.9, -1.2]} castShadow={isHigh}>
        <boxGeometry args={[2.4, 0.4, 4.6]} />
        <meshStandardMaterial color="#5D4037" roughness={0.9} />
      </mesh>
      {[-2.5, -0.5, 1.8].map((zPos, idx) => (
        <group key={idx}>
          <mesh position={[-1.25, 0.5, zPos]} rotation={[0, 0, Math.PI / 2]} castShadow={isHigh}>
            <cylinderGeometry args={[0.5, 0.5, 0.4, 10]} />
            <meshStandardMaterial color="#212121" />
          </mesh>
          <mesh position={[1.25, 0.5, zPos]} rotation={[0, 0, Math.PI / 2]} castShadow={isHigh}>
            <cylinderGeometry args={[0.5, 0.5, 0.4, 10]} />
            <meshStandardMaterial color="#212121" />
          </mesh>
        </group>
      ))}
    </>
  )
}

export default function StrawBalerAndTruck() {
  const { activeAlternative, alternativeProgress, qualityConfig } = useGame3D()
  const balerRef = useRef(null)
  const truckRef = useRef(null)
  const truckModelRef = useRef(null)
  const dustRef = useRef(null)
  const fieldBaleRefs = useRef([])
  const bedBaleRefs = useRef([])
  const bedSlotsRef = useRef(DEFAULT_BED_SLOTS.map((s) => [...s]))
  const bedMeasuredRef = useRef(false)

  const stateSnapshotRef = useRef({
    progress: 0,
    fieldBales: 0,
    flyingBales: 0,
    loadedOnTruck: 0,
    truckPos: [TRUCK_ROAD_START[0], TRUCK_ROAD_START[1]],
    truckVisible: false,
    balerVisible: false
  })

  const isHigh = qualityConfig.shadows
  const isActive = activeAlternative === 'bale_sell'

  useEffect(() => {
    if (!isActive) {
      bedMeasuredRef.current = false
      bedSlotsRef.current = DEFAULT_BED_SLOTS.map((s) => [...s])
      stateSnapshotRef.current = {
        progress: 0,
        fieldBales: 0,
        flyingBales: 0,
        loadedOnTruck: 0,
        truckPos: [TRUCK_ROAD_START[0], TRUCK_ROAD_START[1]],
        truckVisible: false,
        balerVisible: false
      }
    }
    if (typeof window !== 'undefined') {
      if (!window.__wes_debug) window.__wes_debug = {}
      window.__wes_debug.getBaleSellState = () => ({
        ...stateSnapshotRef.current,
        truckPos: [...stateSnapshotRef.current.truckPos]
      })
      return () => {
        if (window.__wes_debug) {
          delete window.__wes_debug.getBaleSellState
        }
      }
    }
  }, [isActive])

  useFrame(({ clock }) => {
    if (!isActive) return
    const p = Math.max(0, Math.min(1, alternativeProgress || 0))

    // Measure truck model bounding box once to place bed slots cleanly for both GLB and procedural truck
    if (!bedMeasuredRef.current && truckModelRef.current && truckRef.current) {
      truckModelRef.current.updateWorldMatrix(true, true)
      _tempBox.setFromObject(truckModelRef.current)
      if (!_tempBox.isEmpty()) {
        // Convert world box into truckRef local coordinates
        const invMat = truckRef.current.matrixWorld.clone().invert()
        _tempBox.applyMatrix4(invMat)
        _tempBox.getSize(_tempSize)
        _tempBox.getCenter(_tempCenter)
        const bedY = _tempBox.min.y + _tempSize.y * 0.42
        const rearZ = _tempCenter.z - _tempSize.z * 0.16
        const halfX = Math.min(0.6, Math.max(0.35, _tempSize.x * 0.2))
        const stepZ = Math.min(0.95, Math.max(0.55, _tempSize.z * 0.16))
        bedSlotsRef.current = [
          [_tempCenter.x - halfX, bedY, rearZ - stepZ],
          [_tempCenter.x + halfX, bedY, rearZ - stepZ],
          [_tempCenter.x - halfX, bedY, rearZ + stepZ * 0.3],
          [_tempCenter.x + halfX, bedY, rearZ + stepZ * 0.3],
          [_tempCenter.x - halfX, bedY + 0.85, rearZ - stepZ * 0.35],
          [_tempCenter.x + halfX, bedY + 0.85, rearZ - stepZ * 0.35]
        ]
        bedMeasuredRef.current = true
      }
    }

    // 1. BALING (p 0.00 - 0.35, exit 0.33 - 0.43)
    let balerVisible = false
    if (balerRef.current) {
      if (p <= 0.33) {
        const segFloat = (p / 0.33) * TOTAL_BALES
        const segIdx = Math.min(TOTAL_BALES - 1, Math.floor(segFloat))
        const segT = segFloat - segIdx
        const from = segIdx === 0 ? BALER_START : [TARGET_PILES[segIdx - 1].x, TARGET_PILES[segIdx - 1].z]
        const to = [TARGET_PILES[segIdx].x, TARGET_PILES[segIdx].z]
        const bx = THREE.MathUtils.lerp(from[0], to[0], segT)
        const bz = THREE.MathUtils.lerp(from[1], to[1], segT)
        balerRef.current.position.set(bx, 0, bz)
        balerRef.current.rotation.y = Math.atan2(to[0] - from[0], to[1] - from[1])
        balerRef.current.visible = true
        balerVisible = true
      } else if (p <= 0.43) {
        const exitT = (p - 0.33) / 0.1
        const lastPile = TARGET_PILES[TOTAL_BALES - 1]
        const bx = THREE.MathUtils.lerp(lastPile.x, BALER_EXIT[0], exitT)
        const bz = THREE.MathUtils.lerp(lastPile.z, BALER_EXIT[1], exitT)
        balerRef.current.position.set(bx, 0, bz)
        balerRef.current.rotation.y = Math.atan2(BALER_EXIT[0] - lastPile.x, BALER_EXIT[1] - lastPile.z)
        balerRef.current.visible = true
        balerVisible = true
      } else {
        balerRef.current.visible = false
      }
    }

    // 2. TRUCK POSITION & DEPARTURE (p 0.28 - 1.00)
    let tx = TRUCK_ROAD_START[0]
    let tz = TRUCK_ROAD_START[1]
    let truckVisible = false
    let isDriving = false

    if (truckRef.current) {
      if (p < 0.28) {
        truckRef.current.visible = false
      } else if (p < 0.38) {
        const arriveT = (p - 0.28) / 0.1
        const smoothT = 1 - Math.pow(1 - arriveT, 2)
        tx = THREE.MathUtils.lerp(TRUCK_ROAD_START[0], TRUCK_LOADING_SPOT[0], smoothT)
        tz = THREE.MathUtils.lerp(TRUCK_ROAD_START[1], TRUCK_LOADING_SPOT[1], smoothT)
        truckRef.current.position.set(tx, 0, tz)
        truckRef.current.rotation.y = THREE.MathUtils.lerp(-0.4, 0, smoothT)
        truckRef.current.visible = true
        truckVisible = true
        isDriving = true
      } else if (p < 0.70) {
        tx = TRUCK_LOADING_SPOT[0]
        tz = TRUCK_LOADING_SPOT[1]
        truckRef.current.position.set(tx, 0, tz)
        truckRef.current.rotation.y = 0
        truckRef.current.visible = true
        truckVisible = true
      } else {
        const departT = (p - 0.70) / 0.30
        const accelT = departT * departT
        tx = THREE.MathUtils.lerp(TRUCK_LOADING_SPOT[0], TRUCK_DEPART_END[0], departT)
        tz = THREE.MathUtils.lerp(TRUCK_LOADING_SPOT[1], TRUCK_DEPART_END[1], accelT)
        const distFromSpot = Math.hypot(tx - TRUCK_LOADING_SPOT[0], tz - TRUCK_LOADING_SPOT[1])
        truckRef.current.position.set(tx, 0, tz)
        truckRef.current.rotation.y = 0.03
        truckVisible = distFromSpot <= 45.0 && p < 0.995
        truckRef.current.visible = truckVisible
        isDriving = truckVisible
      }
    }

    if (dustRef.current) {
      dustRef.current.visible = isDriving
      if (isDriving) {
        const pulse = 0.8 + Math.sin(clock.getElapsedTime() * 14) * 0.25
        dustRef.current.scale.set(pulse * 1.4, pulse * 0.8, pulse * 1.4)
      }
    }

    // 3. BALES: SPAWN -> FIELD -> FLYING ARC -> TRUCK BED SLOTS
    let fieldBales = 0
    let flyingBales = 0
    let loadedOnTruck = 0

    for (let i = 0; i < TOTAL_BALES; i++) {
      const pile = TARGET_PILES[i]
      const spawnP = ((i + 0.5) / TOTAL_BALES) * 0.32
      const flyStart = 0.38 + i * (0.30 / TOTAL_BALES)
      const flyEnd = flyStart + 0.30 / TOTAL_BALES

      const fieldMesh = fieldBaleRefs.current[i]
      const bedMesh = bedBaleRefs.current[i]
      const slot = bedSlotsRef.current[i] || DEFAULT_BED_SLOTS[i]

      if (bedMesh) {
        bedMesh.position.set(slot[0], slot[1], slot[2])
      }

      if (p < spawnP) {
        if (fieldMesh) fieldMesh.visible = false
        if (bedMesh) bedMesh.visible = false
      } else if (p < flyStart) {
        fieldBales++
        if (fieldMesh) {
          const popT = Math.min(1, (p - spawnP) / 0.017)
          const popScale = Math.max(0.05, popT)
          fieldMesh.position.set(pile.x, 0, pile.z)
          fieldMesh.scale.setScalar(popScale)
          fieldMesh.visible = true
        }
        if (bedMesh) bedMesh.visible = false
      } else if (p < flyEnd) {
        flyingBales++
        const flyT = (p - flyStart) / (flyEnd - flyStart)
        const targetWorldX = tx + slot[0]
        const targetWorldY = slot[1]
        const targetWorldZ = tz + slot[2]
        if (fieldMesh) {
          _tempVec.set(
            THREE.MathUtils.lerp(pile.x, targetWorldX, flyT),
            THREE.MathUtils.lerp(0, targetWorldY, flyT) + 4 * 2.4 * flyT * (1 - flyT),
            THREE.MathUtils.lerp(pile.z, targetWorldZ, flyT)
          )
          fieldMesh.position.copy(_tempVec)
          fieldMesh.scale.setScalar(THREE.MathUtils.lerp(1.0, 0.78, flyT))
          fieldMesh.visible = true
        }
        if (bedMesh) bedMesh.visible = false
      } else {
        loadedOnTruck++
        if (fieldMesh) fieldMesh.visible = false
        if (bedMesh) bedMesh.visible = true
      }
    }

    stateSnapshotRef.current = {
      progress: p,
      fieldBales,
      flyingBales,
      loadedOnTruck,
      truckPos: [tx, tz],
      truckVisible,
      balerVisible
    }

    // 4. CAMERA TARGET UPDATES
    if (typeof window !== 'undefined') {
      if (!window.__wes_alt_targets) window.__wes_alt_targets = {}
      if (p < 0.30 && balerRef.current) {
        const bp = balerRef.current.position
        window.__wes_alt_targets.bale_sell = { x: bp.x, y: 1.0, z: bp.z, halfW: 1.5, halfH: 1.2, halfD: 1.8 }
      } else if (p < 0.70) {
        window.__wes_alt_targets.bale_sell = { x: 0.6, y: 1.2, z: 12.2, halfW: 2.2, halfH: 1.6, halfD: 3.4 }
      } else if (truckVisible) {
        window.__wes_alt_targets.bale_sell = {
          x: tx,
          y: 1.4,
          z: Math.min(tz, 34.0),
          halfW: 1.8,
          halfH: 1.5,
          halfD: 3.2
        }
      } else {
        window.__wes_alt_targets.bale_sell = { x: -1.2, y: 1.2, z: 10.0, halfW: 2.0, halfH: 1.5, halfD: 2.5 }
      }
    }
  })

  if (!isActive) return null

  return (
    <group name="BalerAndBiomassTruckGroup">
      {/* 6 Field / Flying Round Bales (start hidden at p=0) */}
      {TARGET_PILES.map((pile, idx) => (
        <group
          key={pile.id}
          ref={(el) => {
            fieldBaleRefs.current[idx] = el
          }}
          position={[pile.x, 0, pile.z]}
          visible={false}
        >
          <RoundBale scale={pile.scale * 1.05} qualityConfig={qualityConfig} />
        </group>
      ))}

      {/* 1. Agricultural Baler Machine */}
      <group ref={balerRef} position={[BALER_START[0], 0, BALER_START[1]]} visible={false}>
        <ModelWithFallback
          assetId="baler"
          fallback={() => <ProceduralBaler isHigh={isHigh} />}
        />
      </group>

      {/* 2. Flatbed Biomass Transport Truck + Dynamic Bed Slots */}
      <group ref={truckRef} position={[TRUCK_ROAD_START[0], 0, TRUCK_ROAD_START[1]]} visible={false}>
        <group ref={truckModelRef}>
          <ModelWithFallback
            assetId="truck"
            fallback={() => <ProceduralTruck isHigh={isHigh} />}
          />
        </group>

        {/* Numbered bed slots parented to truck so loaded bales move with it */}
        <group name="TruckBedBales">
          {TARGET_PILES.map((pile, idx) => (
            <group
              key={`bed-${pile.id}`}
              ref={(el) => {
                bedBaleRefs.current[idx] = el
              }}
              position={DEFAULT_BED_SLOTS[idx]}
              visible={false}
            >
              <RoundBale scale={0.78} qualityConfig={qualityConfig} />
            </group>
          ))}
        </group>

        {/* Rear wheel dust puff while driving */}
        <mesh ref={dustRef} position={[0, 0.35, -3.2]} geometry={DUST_GEO} material={DUST_MAT} visible={false} />
      </group>
    </group>
  )
}
