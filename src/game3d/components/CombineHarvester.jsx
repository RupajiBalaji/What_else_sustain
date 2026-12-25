import React, { useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { useGame3D } from '../context/Game3DContext'
import * as THREE from 'three'
import { PASS_X, HEADER_OFFSET, PASS_LENGTH, cutterZ } from '../world/harvest'

const straw = new THREE.Object3D()

function Chaff({ getHarvestProgress }) {
  const ref = useRef()
  useFrame(() => {
    const p = getHarvestProgress()
    const mesh = ref.current
    if (!mesh) return
    for (let i = 0; i < 64; i++) {
      const age = (p * 14 + i / 64) % 1
      straw.position.set(Math.sin(i * 43) * (0.65 + age * 0.55),
        1.12 + 0.35 * age - 1.42 * age * age, -2.12 - (1.7 + Math.sin(i) * 0.5) * age)
      straw.rotation.set(i + age * 5, i, age * 9)
      straw.updateMatrix()
      mesh.setMatrixAt(i, straw.matrix)
    }
    mesh.instanceMatrix.needsUpdate = true
  })
  return <instancedMesh ref={ref} args={[null, null, 64]} frustumCulled={false}>
    <boxGeometry args={[0.035, 0.035, 0.23]} />
    <meshStandardMaterial color="#e8bc6b" />
  </instancedMesh>
}

function Wheel({ side, front, getHarvestProgress }) {
  const wheel = useRef()
  const radius = front ? 0.9 : 0.55
  useFrame(() => {
    wheel.current.rotation.x = PASS_LENGTH * getHarvestProgress() / radius
  })
  return <group ref={wheel} position={[side * 1.28, radius, front ? 0.6 : -1.65]}>
    <mesh rotation={[0, 0, Math.PI / 2]} castShadow>
      <cylinderGeometry args={[radius, radius, 0.5, 20]} />
      <meshStandardMaterial color="#252628" roughness={0.95} />
    </mesh>
    <mesh position={[side * 0.26, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
      <cylinderGeometry args={[radius * 0.57, radius * 0.57, 0.08, 16]} />
      <meshStandardMaterial color="#e4a442" metalness={0.35} />
    </mesh>
    <mesh position={[side * 0.31, 0, 0]}>
      <boxGeometry args={[0.04, radius * 0.92, radius * 0.18]} />
      <meshStandardMaterial color="#504138" />
    </mesh>
  </group>
}

export function ProceduralHarvesterMesh({ isHigh, reelRef, getHarvestProgress }) {
  return (
    <>
      {/* 1. Main Machine Body */}
      <mesh position={[0, 1.6, -0.2]} castShadow={isHigh} receiveShadow={isHigh}>
        <boxGeometry args={[2.4, 1.8, 3.8]} />
        <meshStandardMaterial color="#FFA000" roughness={0.4} metalness={0.4} />
      </mesh>

      {/* Driver Cabin */}
      <mesh position={[0.4, 2.7, 0.6]} castShadow={isHigh}>
        <boxGeometry args={[1.4, 1.2, 1.5]} />
        <meshStandardMaterial color="#37474F" roughness={0.6} />
      </mesh>
      {/* Cabin Glass Windshield */}
      <mesh position={[0.4, 2.7, 1.36]}>
        <planeGeometry args={[1.2, 0.9]} />
        <meshStandardMaterial color="#81D4FA" roughness={0.1} metalness={0.7} />
      </mesh>

      <mesh position={[0.4, 3.36, 0.6]} castShadow={isHigh}>
        <boxGeometry args={[1.68, 0.12, 1.8]} />
        <meshStandardMaterial color="#fff1cc" />
      </mesh>
      <mesh position={[1.11, 2.76, 0.65]}>
        <boxGeometry args={[0.03, 0.82, 1.15]} />
        <meshStandardMaterial color="#82b4c2" roughness={0.22} />
      </mesh>
      <mesh position={[1.21, 2, -0.25]}>
        <boxGeometry args={[0.04, 0.29, 3.6]} />
        <meshStandardMaterial color="#28573a" />
      </mesh>
      <mesh position={[0, 1.65, 1.72]}>
        <boxGeometry args={[2.1, 0.45, 0.08]} />
        <meshStandardMaterial color="#383d37" />
      </mesh>
      {[-0.85, 0.85].map(x => <mesh key={x} position={[x, 1.67, 1.78]}>
        <boxGeometry args={[0.32, 0.17, 0.06]} />
        <meshStandardMaterial emissive="#ffdb9a" emissiveIntensity={0.65} />
      </mesh>)}
      <mesh position={[0, 0.77, 1.86]} rotation={[0.42, 0, 0]}>
        <boxGeometry args={[1.64, 0.54, 1.47]} />
        <meshStandardMaterial color="#305f45" />
      </mesh>
      {/* 2. Front Wide Cutting Header */}
      <group position={[0, 0.45, 2.5]}>
        <mesh castShadow={isHigh} receiveShadow={isHigh}>
          <boxGeometry args={[3.8, 0.5, 1.2]} />
          <meshStandardMaterial color="#2E7D32" roughness={0.6} />
        </mesh>

        {/* Rotating Cylinder Reel */}
        <group ref={reelRef} position={[0, 0.35, 0.2]}>
          <mesh rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.35, 0.35, 3.6, 8]} />
            <meshStandardMaterial color="#EEEEEE" metalness={0.8} roughness={0.3} />
          </mesh>
          <mesh position={[0, 0.35, 0]}>
            <boxGeometry args={[3.6, 0.05, 0.2]} />
            <meshStandardMaterial color="#C62828" />
          </mesh>
          <mesh position={[0, -0.35, 0]}>
            <boxGeometry args={[3.6, 0.05, 0.2]} />
            <meshStandardMaterial color="#C62828" />
          </mesh>
        </group>
      </group>

      {/* 3. Grain Unloading Pipe (Auger) */}
      <mesh position={[-1.4, 2.8, -0.6]} rotation={[0.2, 0.5, -0.4]}>
        <cylinderGeometry args={[0.15, 0.15, 2.8, 6]} />
        <meshStandardMaterial color="#FFA000" metalness={0.5} roughness={0.4} />
      </mesh>

      {[-1, 1].map(side => <React.Fragment key={side}>
        <Wheel side={side} front getHarvestProgress={getHarvestProgress} />
        <Wheel side={side} getHarvestProgress={getHarvestProgress} />
      </React.Fragment>)}
      <mesh position={[0, 1.18, -2.12]}>
        <boxGeometry args={[1.7, 0.42, 0.18]} />
        <meshStandardMaterial color="#38352d" />
      </mesh>
    </>
  )
}

export default function CombineHarvester() {
  const { harvestState, getHarvestProgress, qualityConfig, reducedMotion } = useGame3D()
  const groupRef = useRef(null)
  const reelRef = useRef(null)

  useFrame(() => {
    if (!groupRef.current) return
    const p = getHarvestProgress()
    groupRef.current.position.z = cutterZ(p) - HEADER_OFFSET
    if (reelRef.current) reelRef.current.rotation.x = p * PASS_LENGTH / 0.35
  })

  if (harvestState !== 'harvesting') return null
  return (
    <group ref={groupRef} position={[PASS_X, 0, cutterZ(0) - HEADER_OFFSET]} name="CombineHarvester">
      <ProceduralHarvesterMesh isHigh={qualityConfig.shadows} reelRef={reelRef} getHarvestProgress={getHarvestProgress} />
      {!reducedMotion && qualityConfig.tier !== 'low' && <Chaff getHarvestProgress={getHarvestProgress} />}
    </group>
  )
}
