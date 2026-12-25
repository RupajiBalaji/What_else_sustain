import { runs, seederPose, discStart, trailLength } from '../world/residue'
import React, { useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { useGame3D } from '../context/Game3DContext'
import ModelWithFallback from '../assets/ModelLoader'

function ProceduralTractorBody({ isHigh }) {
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

      {/* Exhaust Pipe */}
      <mesh position={[0.65, 2.1, 1.2]} castShadow={isHigh}>
        <cylinderGeometry args={[0.08, 0.08, 1.6, 6]} />
        <meshStandardMaterial color="#424242" metalness={0.8} roughness={0.4} />
      </mesh>

      {/* Big Rear Wheels & Yellow Rims */}
      <mesh position={[-1.0, 1.0, -0.8]} rotation={[0, 0, Math.PI / 2]} castShadow={isHigh}>
        <cylinderGeometry args={[1.0, 1.0, 0.6, 12]} />
        <meshStandardMaterial color="#262626" roughness={0.95} />
      </mesh>
      <mesh position={[1.0, 1.0, -0.8]} rotation={[0, 0, Math.PI / 2]} castShadow={isHigh}>
        <cylinderGeometry args={[1.0, 1.0, 0.6, 12]} />
        <meshStandardMaterial color="#262626" roughness={0.95} />
      </mesh>
      <mesh position={[-1.05, 1.0, -0.8]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.5, 0.5, 0.65, 8]} />
        <meshStandardMaterial color="#FBC02D" metalness={0.4} roughness={0.4} />
      </mesh>
      <mesh position={[1.05, 1.0, -0.8]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.5, 0.5, 0.65, 8]} />
        <meshStandardMaterial color="#FBC02D" metalness={0.4} roughness={0.4} />
      </mesh>

      {/* Smaller Front Wheels */}
      <mesh position={[-0.85, 0.55, 1.5]} rotation={[0, 0, Math.PI / 2]} castShadow={isHigh}>
        <cylinderGeometry args={[0.55, 0.55, 0.4, 10]} />
        <meshStandardMaterial color="#262626" roughness={0.95} />
      </mesh>
      <mesh position={[0.85, 0.55, 1.5]} rotation={[0, 0, Math.PI / 2]} castShadow={isHigh}>
        <cylinderGeometry args={[0.55, 0.55, 0.4, 10]} />
        <meshStandardMaterial color="#262626" roughness={0.95} />
      </mesh>
    </group>
  )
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
      {runs.map(run => {
        const length = trailLength(run, alternativeProgress)
        if (!length) return null
        return <group key={run.z} name="SeedDrillTrail"
          position={[discStart(run) + length / 2, .035, run.z]} scale={[Math.abs(length), 1, 1]}>
          {[-.8, -.4, 0, .4, .8].map(offset => (
            <mesh key={offset} position={[0, 0, offset]} rotation={[-Math.PI / 2, 0, 0]}>
              <planeGeometry args={[1, .13]} />
              <meshStandardMaterial color="#46301d" roughness={1} />
            </mesh>
          ))}
        </group>
      })}
      <group ref={tractorRef} name="HappySeederTractor">
      {/* 1. Working Tractor Body with Model Support */}
      <ModelWithFallback
        assetId="tractor"
        fallback={() => <ProceduralTractorBody isHigh={isHigh} />}
      />

      {/* 2. Rear-Hitch Mounted Happy Seeder Machine */}
      <group position={[0, 0, -2.4]} name="HappySeederImplement">
        <mesh position={[0, 0.5, 0.4]}>
          <boxGeometry args={[0.4, 0.15, 0.9]} />
          <meshStandardMaterial color="#424242" metalness={0.8} />
        </mesh>
        <mesh position={[0, 1.0, 0]} castShadow={isHigh}>
          <boxGeometry args={[2.2, 0.7, 0.9]} />
          <meshStandardMaterial color="#D32F2F" roughness={0.5} />
        </mesh>
        {[-0.8, -0.4, 0, 0.4, 0.8].map((dx, idx) => (
          <group key={idx} position={[dx, 0.35, -0.2]}>
            <mesh rotation={[0, 0, Math.PI / 2]} castShadow={isHigh}>
              <cylinderGeometry args={[0.35, 0.35, 0.08, 10]} />
              <meshStandardMaterial color="#9E9E9E" metalness={0.9} roughness={0.2} />
            </mesh>
          </group>
        ))}
        <mesh position={[0, 0.25, -0.7]} rotation={[0, 0, Math.PI / 2]} castShadow={isHigh}>
          <cylinderGeometry args={[0.25, 0.25, 2.0, 12]} />
          <meshStandardMaterial color="#212121" roughness={0.9} />
        </mesh>
      </group>
      </group>
    </group>
  )
}
