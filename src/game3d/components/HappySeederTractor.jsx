import { runs, discOffsets, hitchMotion, seederDistance, seederPose, discStart, trailLength } from '../world/residue'
import { Object3D } from 'three'
import React, { useLayoutEffect, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { useGame3D } from '../context/Game3DContext'
import ModelWithFallback from '../assets/ModelLoader'

function SeederWheel({ side, front, distance, steering = 0, isHigh }) {
  const radius = front ? .55 : 1
  const width = front ? .4 : .6
  return <group position={[side * (front ? .85 : 1), radius, front ? 1.5 : -.8]}
    rotation={[distance / radius, steering, 0, 'YXZ']}>
    <mesh rotation={[0, 0, Math.PI / 2]} castShadow={isHigh}>
      <cylinderGeometry args={[radius, radius, width, 18]} />
      <meshStandardMaterial color="#262626" roughness={.95} />
    </mesh>
    <mesh position={[side * width / 2, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
      <cylinderGeometry args={[radius * .56, radius * .56, .08, 16]} />
      <meshStandardMaterial color="#e4a72e" metalness={.28} />
    </mesh>
    <mesh position={[side * (width / 2 + .045), 0, 0]}>
      <boxGeometry args={[.025, radius * .88, radius * .16]} />
      <meshStandardMaterial color="#624221" />
    </mesh>
  </group>
}

function ProceduralTractorBody() {
  const { alternativeProgress, qualityConfig } = useGame3D()
  const isHigh = qualityConfig.shadows
  const distance = seederDistance(alternativeProgress)
  const { steering } = hitchMotion(alternativeProgress)
  return (
    <group position={[0, 0, 0]}>
      {/* Engine Hood (Front) - Classic farm green */}
      <mesh position={[0, 1.1, 0.8]} castShadow={isHigh}>
        <boxGeometry args={[1.5, 1.1, 2.2]} />
        <meshStandardMaterial color="#2E7D32" roughness={0.6} metalness={0.05} />
      </mesh>

      {/* Front Radiator Grille & Yellow Trim */}
      <mesh position={[0, 1.0, 1.91]}>
        <planeGeometry args={[1.2, 0.8]} />
        <meshStandardMaterial color="#212121" roughness={0.9} />
      </mesh>
      <mesh position={[0, 1.45, 1.91]}>
        <planeGeometry args={[1.3, 0.12]} />
        <meshStandardMaterial color="#FBC02D" roughness={0.4} metalness={0.1} />
      </mesh>
      <mesh position={[0, 1.66, 0.8]}>
        <boxGeometry args={[0.2, 0.02, 2.18]} />
        <meshStandardMaterial color="#FBC02D" roughness={0.4} metalness={0.1} />
      </mesh>

      {/* Driver Platform & Seat */}
      <mesh position={[0, 0.8, -0.7]} castShadow={isHigh}>
        <boxGeometry args={[1.6, 0.6, 1.6]} />
        <meshStandardMaterial color="#37474F" roughness={0.7} />
      </mesh>
      <mesh position={[0, 1.4, -0.9]} castShadow={isHigh}>
        <boxGeometry args={[0.9, 0.6, 0.8]} />
        <meshStandardMaterial color="#212121" roughness={0.9} />
      </mesh>

      {/* Roll frame, canopy and seated operator, facing the direction of travel. */}
      <mesh position={[0,3.16,-.68]} castShadow={isHigh}>
        <boxGeometry args={[2.05,.12,1.84]} />
        <meshStandardMaterial color="#e8c484" />
      </mesh>
      <group name="SeederOperator" position={[0,1.68,-.82]}>
        <mesh position={[0,.4,0]} rotation={[.12,0,0]}>
          <capsuleGeometry args={[.28,.38,4,10]} />
          <meshStandardMaterial color="#f3e5cc" />
        </mesh>
        <mesh position={[0,1,.08]}>
          <sphereGeometry args={[.225,12,8]} />
          <meshStandardMaterial color="#92542e" />
        </mesh>
        <mesh position={[0,1.15,.08]}>
          <cylinderGeometry args={[.22,.32,.15,14]} />
          <meshStandardMaterial color="#d38a30" />
        </mesh>
        <mesh position={[0,.41,.58]} rotation={[.68,0,0]}>
          <torusGeometry args={[.25,.035,6,16]} />
          <meshStandardMaterial color="#222629" />
        </mesh>
      </group>

      {/* Exhaust Pipe */}
      <mesh position={[0.65, 2.1, 1.2]} castShadow={isHigh}>
        <cylinderGeometry args={[0.08, 0.08, 1.6, 6]} />
        <meshStandardMaterial color="#424242" metalness={0.8} roughness={0.4} />
      </mesh>

      {[-1, 1].map(side => <group key={side}>
        <mesh position={[side*.65,2.08,-1.28]}>
          <boxGeometry args={[.08,2.08,.08]} />
          <meshStandardMaterial color="#30383c" />
        </mesh>
        <mesh position={[side*.255,2.15,-.52]} rotation={[-1.23,0,0]}>
          <capsuleGeometry args={[.085,.48,3,8]} />
          <meshStandardMaterial color="#f3e5cc" />
        </mesh>
        <mesh position={[side*.16,1.73,-.42]}>
          <boxGeometry args={[.24,.22,.72]} />
          <meshStandardMaterial color="#434a50" />
        </mesh>
        <mesh position={[side*.49,1.28,1.93]}>
          <circleGeometry args={[.115,12]} />
          <meshStandardMaterial color="#fff1c6" />
        </mesh>
        <SeederWheel side={side} front={false} distance={distance} isHigh={isHigh} />
        <SeederWheel side={side} front steering={steering} distance={distance} isHigh={isHigh} />
      </group>)}
    </group>
  )
}

// Two draw calls for all furrows and the emerging green crop, including on phones.
function DrillRows({ progress, green = false }) {
  const ref = useRef(null)
  useLayoutEffect(() => {
    const row = new Object3D()
    let count = 0
    for (const run of runs) {
      const length = trailLength(run, progress)
      if (!length) continue
      row.rotation.x = -Math.PI / 2
      row.scale.set(Math.abs(length), green ? .17 : .26, 1)
      for (const offset of discOffsets) {
        row.position.set(discStart(run) + length / 2, green ? .048 : .035, run.z + offset)
        row.updateMatrix()
        ref.current.setMatrixAt(count++, row.matrix)
      }
    }
    ref.current.count = count
    ref.current.instanceMatrix.needsUpdate = true
  }, [progress, green])
  return <instancedMesh ref={ref} frustumCulled={false} args={[null, null, runs.length * discOffsets.length]}
    name={green ? 'EmergingCrop' : 'SeedDrillTrail'}>
    <planeGeometry args={[1, 1]} />
    <meshStandardMaterial color={green ? '#608d32' : '#46301d'} roughness={1} />
  </instancedMesh>
}

export default function HappySeederTractor() {
  const { activeAlternative, alternativeProgress, qualityConfig } = useGame3D()
  const tractorRef = useRef(null)

  const isHigh = qualityConfig.shadows
  const isActive = activeAlternative === 'happy_seeder'

  useFrame(() => {
    if (!tractorRef.current || !isActive) return

    const { x, z, yaw: rotY } = seederPose(alternativeProgress)
    tractorRef.current.position.set(x, 0, z)
    tractorRef.current.rotation.y = rotY
    if (typeof window !== 'undefined') {
      if (!window.__wes_alt_targets) window.__wes_alt_targets = {}
      window.__wes_alt_targets.happy_seeder = { x, y: 1.1, z, halfW: 1.6, halfH: 1.3, halfD: 2.2 }
    }
  })

  if (!isActive) return null

  return (
    <group name="HappySeederSystem">
      <DrillRows progress={alternativeProgress} />
      <DrillRows progress={Math.max(0, alternativeProgress - .025)} green />
      <group ref={tractorRef} name="HappySeederTractor">
      {/* 1. Working Tractor Body with Model Support */}
      <ModelWithFallback
        assetId="tractor"
        fallback={ProceduralTractorBody}
      />

      {/* 2. Rear-Hitch Mounted Happy Seeder Machine */}
      <group position={[0, .5, -1.55]} rotation={[.52 * hitchMotion(alternativeProgress).lift, 0, 0]}>
      <group position={[0, -.5, -.85]} name="HappySeederImplement">
        <mesh position={[0, 0.5, 0.4]}>
          <boxGeometry args={[0.4, 0.15, 0.9]} />
          <meshStandardMaterial color="#424242" metalness={0.8} />
        </mesh>
        <mesh position={[0, 1.0, 0]} castShadow={isHigh}>
          <boxGeometry args={[3.9, 0.7, 0.9]} />
          <meshStandardMaterial color="#D32F2F" roughness={0.5} />
        </mesh>
        <mesh position={[0,1.37,0]}>
          <boxGeometry args={[3.96,.08,.95]} />
          <meshStandardMaterial color="#922825" />
        </mesh>
        {discOffsets.map((dx, idx) => (
          <group key={idx} position={[dx, 0.35, -0.2]}>
            <mesh position={[0,.2,.08]} rotation={[.4,0,0]}>
              <cylinderGeometry args={[.055,.04,.46,6]} />
              <meshStandardMaterial color="#373c40" />
            </mesh>
            <mesh rotation={[0, 0, Math.PI / 2]} castShadow={isHigh}>
              <cylinderGeometry args={[0.35, 0.35, 0.08, 10]} />
              <meshStandardMaterial color="#9E9E9E" metalness={0.9} roughness={0.2} />
            </mesh>
          </group>
        ))}
        <mesh position={[0, 0.25, -0.7]} rotation={[0, 0, Math.PI / 2]} castShadow={isHigh}>
          <cylinderGeometry args={[0.25, 0.25, 3.9, 12]} />
          <meshStandardMaterial color="#212121" roughness={0.9} />
        </mesh>
      </group>
      </group>
      </group>
    </group>
  )
}
