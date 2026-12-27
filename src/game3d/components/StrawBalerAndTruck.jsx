import { ease } from '../world/residue'
import React, { useRef, useEffect } from 'react'
import * as THREE from 'three'
import { useFrame } from '@react-three/fiber'
import { useGame3D } from '../context/Game3DContext'
import { STRAW_PILES_DATA } from './StrawPiles'
import { BALE_COUNT, baleSpawn, pickupTime } from '../world/farmObstacles'
import ModelWithFallback from '../assets/ModelLoader'

const BALE_CYL_GEO = new THREE.CylinderGeometry(0.7, 0.7, 1.4, 12)
const BALE_TORUS_GEO = new THREE.TorusGeometry(0.71, 0.02, 6, 16)
const BALE_BODY_MAT = new THREE.MeshStandardMaterial({ color: '#F5B041', roughness: 0.9 })
const BALE_STRAP_MAT = new THREE.MeshBasicMaterial({ color: '#212121' })
const DUST_GEO = new THREE.SphereGeometry(0.45, 8, 6)
const DUST_MAT = new THREE.MeshBasicMaterial({ color: '#D7CCC8', transparent: true, opacity: 0.45 })

const TARGET_PILES = STRAW_PILES_DATA.slice(0, BALE_COUNT)
const TOTAL_BALES = TARGET_PILES.length
const BALER_START = [2.0, 9.5]
const BALER_EXIT = [-26.0, 22.0]
const TRUCK_ROAD_START = [5.5, 4.0]
const TRUCK_LOADING_SPOT = [1.8, 12.2]
const TRUCK_DEPART_END = [3.2, 62.0]

// Two bales across each of three rows. The bed surface is at y=1.1.
const BED_SLOTS = Array.from({ length: TOTAL_BALES }, (_, i) => [
  i % 2 ? .56 : -.56, 1.14, -2.5 + Math.floor(i / 2) * 1.27
])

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
      <mesh position={[0, 2.46, 2.2]} castShadow={isHigh}>
        <boxGeometry args={[2.32, .12, 1.96]} />
        <meshStandardMaterial color="#e6dbc7" />
      </mesh>
      <mesh position={[0, 1.8, 2.24]}>
        <boxGeometry args={[2.23, .78, 1.4]} />
        <meshStandardMaterial color="#30556b" />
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

export default function StrawBalerAndTruck({ bales }) {
  const { activeAlternative, alternativeProgress, qualityConfig } = useGame3D()
  const balerRef = useRef(null)
  const truckRef = useRef(null)
  const boom = useRef(null)
  const cable = useRef(null)
  const dustRef = useRef(null)
  const fieldBaleRefs = useRef([])
  const bedBaleRefs = useRef([])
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
        balePositions: bales.map(({ x, z, roll }) => ({ x, z, roll })),
        truckPos: [...stateSnapshotRef.current.truckPos]
      })
      return () => {
        if (window.__wes_debug) {
          delete window.__wes_debug.getBaleSellState
        }
      }
    }
  }, [isActive, bales])

  useFrame(({ clock }) => {
    if (!isActive) return
    const p = Math.max(0, Math.min(1, alternativeProgress || 0))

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

    // One suspended bale at a time. Retract the hoist before departure.
    boom.current.visible = truckVisible
    cable.current.visible = false
    boom.current.position.set(tx + 1.1, 5.3, tz - 1.6)
    boom.current.rotation.y = 0
    boom.current.scale.z = 2.6
    let fieldBales = 0
    let flyingBales = 0
    let loadedOnTruck = 0

    for (let i = 0; i < TOTAL_BALES; i++) {
      const pile = bales[i]
      const spawnP = baleSpawn(i)
      const flyStart = pickupTime(i)
      const flyEnd = flyStart + 0.30 / TOTAL_BALES

      const fieldMesh = fieldBaleRefs.current[i]
      const bedMesh = bedBaleRefs.current[i]
      const slot = BED_SLOTS[i]

      if (fieldMesh) fieldMesh.children[0].rotation.x = pile.roll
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
          const popScale = Math.max(.05, ease(popT))
          fieldMesh.children[0].rotation.x = pile.roll + (1 - popScale) * Math.PI * 2
          fieldMesh.position.set(pile.x, 0, pile.z)
          fieldMesh.scale.set(.6 + .4 * popScale, popScale, popScale)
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
          const transfer = ease((flyT - .2) / .58)
          const lift = ease(flyT / .28)
          const lower = ease((flyT - .74) / .26)
          _tempVec.set(
            THREE.MathUtils.lerp(pile.x, targetWorldX, transfer),
            3.1 * lift + (targetWorldY - 3.1) * lower,
            THREE.MathUtils.lerp(pile.z, targetWorldZ, transfer)
          )
          fieldMesh.position.copy(_tempVec)
          const scale = THREE.MathUtils.lerp(1, .78 / 1.05, transfer)
          fieldMesh.scale.setScalar(scale)
          const baseX = tx + 1.1
          const baseZ = tz - .3
          const dx = _tempVec.x - baseX
          const dz = _tempVec.z - baseZ
          const reach = Math.hypot(dx, dz)
          const height = 5.3
          boom.current.visible = cable.current.visible = true
          boom.current.position.set(baseX + dx / 2, height, baseZ + dz / 2)
          boom.current.scale.z = reach
          boom.current.rotation.y = Math.atan2(dx, dz)
          const hook = _tempVec.y + 1.35 * scale
          cable.current.position.set(_tempVec.x, (height + hook) / 2, _tempVec.z)
          cable.current.scale.y = height - hook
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
        window.__wes_alt_targets.bale_sell = { x: tx, y: 1.8, z: tz, halfW: 2.2, halfH: 1.6, halfD: 3.4 }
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
      <mesh ref={boom} name="LoadingBoom" visible={false}>
        <boxGeometry args={[.15, .2, 1]} />
        <meshStandardMaterial color="#d7932e" />
      </mesh>
      <mesh ref={cable} name="BaleCable" visible={false}>
        <cylinderGeometry args={[.025, .025, 1, 6]} />
        <meshStandardMaterial color="#363733" />
      </mesh>
      {/* 6 Field / Flying Round Bales (start hidden at p=0) */}
      {TARGET_PILES.map((pile, idx) => (
        <group
          key={pile.id}
          name={'FieldBale-' + idx}
          ref={(el) => {
            fieldBaleRefs.current[idx] = el
          }}
          position={[pile.x, 0, pile.z]}
          visible={false}
        >
          <group position={[0, .6825, 0]}>
            <group position={[0, -.6825, 0]}>
              <RoundBale scale={pile.scale * 1.05} qualityConfig={qualityConfig} />
            </group>
          </group>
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
        <mesh position={[1.1, 3.15, -.3]}>
          <boxGeometry args={[.19, 4.3, .19]} />
          <meshStandardMaterial color="#d7932e" />
        </mesh>
        <ProceduralTruck isHigh={isHigh} />
        {/* Numbered bed slots parented to truck so loaded bales move with it */}
        <group name="TruckBedBales">
          {TARGET_PILES.map((pile, idx) => (
            <group
              key={`bed-${pile.id}`}
              ref={(el) => {
                bedBaleRefs.current[idx] = el
              }}
              position={BED_SLOTS[idx]}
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
