import { villageReaction } from '../config/seasonLife'
import { nearPlume } from '../world/burnEffects'
import { useRef, useState } from 'react'
import * as THREE from 'three'
import { useFrame, useThree } from '@react-three/fiber'
import { useGame3D } from '../context/Game3DContext'
import { ManagedOverlay } from '../ui/OverlayManager'
import { useCharacter } from '../assets/useCharacter'
import { audioManager } from '../audio/AudioManager'

const VILLAGERS_DATA = [
  { id: 'v1', assetId: 'villager_1', x: -6, z: 42, rot: 0.1, kurtaColor: '#FFCC80', dhotiColor: '#FFFFFF' },
  { id: 'v2', assetId: 'villager_2', x: -2, z: 39, rot: -0.3, kurtaColor: '#90CAF9', dhotiColor: '#ECEFF1' },
  { id: 'v3', assetId: 'villager_1', x: 12, z: 40, rot: 0.4, kurtaColor: '#A5D6A7', dhotiColor: '#FAFAFA' },
  { id: 'v4', assetId: 'villager_2', x: -14, z: 48, rot: 0.2, kurtaColor: '#FFE082', dhotiColor: '#ECEFF1' },
  { id: 'v5', assetId: 'villager_1', x: 6, z: 43, rot: -0.2, kurtaColor: '#CE93D8', dhotiColor: '#FFFFFF' },
  { id: 'v6', assetId: 'villager_2', x: 18, z: 40, rot: 0.15, kurtaColor: '#EF9A9A', dhotiColor: '#FAFAFA' }
]

// Reusable static geometries for procedural villager fallback
const VILLAGER_TORSO_GEO = new THREE.BoxGeometry(0.55, 0.75, 0.35)
const VILLAGER_HEAD_GEO = new THREE.SphereGeometry(0.22, 10, 10)
const VILLAGER_TURBAN_GEO = new THREE.CylinderGeometry(0.26, 0.25, 0.18, 8)
const VILLAGER_ARM_GEO = new THREE.BoxGeometry(0.16, 0.65, 0.16)
const VILLAGER_LEG_GEO = new THREE.BoxGeometry(0.24, 0.75, 0.3)
;[
  VILLAGER_TORSO_GEO,
  VILLAGER_HEAD_GEO,
  VILLAGER_TURBAN_GEO,
  VILLAGER_ARM_GEO,
  VILLAGER_LEG_GEO,
].forEach(g => {
  g.dispose = () => {}
})

function ProceduralVillager({ data, isCoughing, isWaving, isHigh }) {
  const { camera } = useThree()
  const torsoRef = useRef(null)
  const leftArmRef = useRef(null)
  const rightArmRef = useRef(null)
  const headRef = useRef(null)
  const frameTickRef = useRef(0)

  useFrame(({ clock }) => {
    // Distance LOD: throttle animation ticks if camera is far (> 28m)
    const dx = camera.position.x - data.x
    const dz = camera.position.z - data.z
    const distSq = dx * dx + dz * dz
    if (distSq > 784) { // > 28m away
      frameTickRef.current++
      if (frameTickRef.current % 3 !== 0) return
    }

    const t = clock.getElapsedTime() + data.x
    if (isCoughing) {
      const coughShake = Math.sin(t * 11) * 0.18 + 0.38
      if (torsoRef.current) torsoRef.current.rotation.x = coughShake
      if (headRef.current) headRef.current.rotation.x = coughShake * 0.6
      if (rightArmRef.current) {
        rightArmRef.current.rotation.x = -1.9 + Math.sin(t * 11) * 0.12
        rightArmRef.current.rotation.z = -0.55
      }
      if (leftArmRef.current) {
        leftArmRef.current.rotation.x = -1.6 + Math.sin(t * 11) * 0.12
        leftArmRef.current.rotation.z = 0.45
      }
    } else if (isWaving) {
      if (torsoRef.current) torsoRef.current.rotation.x = 0
      if (headRef.current) headRef.current.rotation.x = 0
      if (leftArmRef.current) leftArmRef.current.rotation.x = 0
      if (rightArmRef.current) {
        rightArmRef.current.rotation.x = -2.4
        rightArmRef.current.rotation.z = Math.sin(t * 8) * 0.45 + 0.3
      }
    } else {
      const breath = Math.sin(t * 2) * 0.03
      if (torsoRef.current) {
        torsoRef.current.rotation.x = breath
        torsoRef.current.position.y = 0.95 + breath * 0.2
      }
      if (leftArmRef.current) leftArmRef.current.rotation.x = 0
      if (rightArmRef.current) {
        rightArmRef.current.rotation.x = 0
        rightArmRef.current.rotation.z = 0
      }
    }
  })

  return (
    <group position={[0, 0, 0]}>
      {/* Torso */}
      <group ref={torsoRef} position={[0, 0.95, 0]}>
        <mesh dispose={null} geometry={VILLAGER_TORSO_GEO} castShadow={isHigh} receiveShadow={isHigh}>
          <meshStandardMaterial color={data.kurtaColor} roughness={0.8} />
        </mesh>

        {/* Head */}
        <mesh dispose={null} ref={headRef} position={[0, 0.58, 0]} geometry={VILLAGER_HEAD_GEO} castShadow={isHigh}>
          <meshStandardMaterial color="#8D5524" roughness={0.7} />
        </mesh>

        {/* Traditional Turban (Pagri) */}
        <mesh dispose={null} position={[0, 0.72, 0]} geometry={VILLAGER_TURBAN_GEO} castShadow={isHigh}>
          <meshStandardMaterial color="#E65100" roughness={0.9} />
        </mesh>
      </group>

      {/* Arms */}
      <mesh dispose={null} ref={leftArmRef} position={[-0.38, 1.15, 0]} geometry={VILLAGER_ARM_GEO} castShadow={isHigh}>
        <meshStandardMaterial color={data.kurtaColor} roughness={0.8} />
      </mesh>
      <mesh dispose={null} ref={rightArmRef} position={[0.38, 1.15, 0]} geometry={VILLAGER_ARM_GEO} castShadow={isHigh}>
        <meshStandardMaterial color={data.kurtaColor} roughness={0.8} />
      </mesh>

      {/* Legs (Dhoti) */}
      <mesh dispose={null} position={[-0.16, 0.38, 0]} geometry={VILLAGER_LEG_GEO} castShadow={isHigh}>
        <meshStandardMaterial color={data.dhotiColor} roughness={0.9} />
      </mesh>
      <mesh dispose={null} position={[0.16, 0.38, 0]} geometry={VILLAGER_LEG_GEO} castShadow={isHigh}>
        <meshStandardMaterial color={data.dhotiColor} roughness={0.9} />
      </mesh>
    </group>
  )
}

function SingleVillager({ data, speaking, reducedMotion, isCoughing, showCoughChip, isWaving, showWaveChip, qualityConfig }) {
  const isHigh = qualityConfig.shadows
  const currentAnim = isCoughing ? 'cough' : isWaving ? 'wave' : 'idle'

  const body = useRef(null)
  const actor = useCharacter(data.assetId, isHigh)
  const elapsed = useRef(0)
  useFrame(({ camera }, dt) => {
    if (body.current) {
      const angle = speaking ? Math.atan2(-data.x, 12 - data.z) : data.rot
      body.current.rotation.y = reducedMotion ? angle : THREE.MathUtils.damp(body.current.rotation.y, angle, 6, dt)
    }
    if (!actor) return
    elapsed.current += dt
    const distance = Math.hypot(camera.position.x - data.x, camera.position.z - data.z)
    if (distance > 28 && elapsed.current < 1 / 12) return
    actor.update(currentAnim, elapsed.current, 1 + data.x * .005)
    elapsed.current = 0
  })

  return (
    <group ref={body} name={"Resident-" + data.id} position={[data.x, 0, data.z]}>
      {/* 3D Villager Model with Procedural Fallback */}
      {actor
        ? <primitive object={actor.scene} dispose={null} />
        : <ProceduralVillager data={data} isCoughing={isCoughing} isWaving={isWaving} isHigh={isHigh} />}

      {/* World-space Cough speech bubble (at most 2 rotating inside safe area) */}
      {showCoughChip && (
        <ManagedOverlay
          id={`villager_cough_${data.id}`}
          priority="cough_chip"
          position={[0, 2.3, 0]}
          icon="😷"
          collapsedBadge="Cough"
          center
          zIndexRange={[15, 0]}
        >
          <div
            data-testid="cough-chip"
            style={{
              backgroundColor: 'rgba(20, 26, 32, 0.94)',
              border: '1.5px solid #EF5350',
              color: '#FF8A80',
              padding: '3px 9px',
              borderRadius: '9999px',
              fontSize: '11px',
              fontWeight: 800,
              whiteSpace: 'nowrap',
              boxShadow: '0 4px 12px rgba(0,0,0,0.4)',
              pointerEvents: 'none'
            }}
          >
            😷 Cough! Smog...
          </div>
        </ManagedOverlay>
      )}

      {/* World-space Cheerful greeting bubble (at most 1 rotating) */}
      {showWaveChip && (
        <ManagedOverlay
          id={`villager_wave_${data.id}`}
          priority="decorative_sign"
          position={[0, 2.3, 0]}
          icon="👋"
          collapsedBadge="Clean Air"
          center
          zIndexRange={[15, 0]}
        >
          <div
            data-testid="wave-chip"
            style={{
              backgroundColor: 'rgba(20, 26, 32, 0.94)',
              border: '1.5px solid #66BB6A',
              color: '#A5D6A7',
              padding: '3px 9px',
              borderRadius: '9999px',
              fontSize: '11px',
              fontWeight: 800,
              whiteSpace: 'nowrap',
              boxShadow: '0 4px 12px rgba(0,0,0,0.4)',
              pointerEvents: 'none'
            }}
          >
            👋 Clean Air! 🌾
          </div>
        </ManagedOverlay>
      )}
    </group>
  )
}

export default function Villagers() {
  const { burnState, activeAlternative, qualityConfig, persistentState, selectedChoiceId,
    farmConfig, crmSubsidyMode, reducedMotion, hasMadeChoice } = useGame3D()
  const speaking = selectedChoiceId && !hasMadeChoice
    ? villageReaction(persistentState, selectedChoiceId, farmConfig, crmSubsidyMode).speaker : -1
  const lastCoughAudioRef = useRef(-Infinity)
  const nextSample = useRef(0)
  const lastMask = useRef(0)
  const lastSeen = useRef(VILLAGERS_DATA.map(() => -Infinity))
  const [mask, setMask] = useState(0)
  const [rotation, setRotation] = useState(0)
  const smoky = !activeAlternative && (burnState === 'burning' || burnState === 'consequence')
  const wave = speaking < 0 && (Boolean(activeAlternative) || (persistentState?.villageHealth >= 78 && burnState === 'idle'))

  useFrame(({ clock, scene }) => {
    const now = clock.elapsedTime
    if (!smoky && lastMask.current === 0 && !wave) return
    if (now < nextSample.current && (smoky || wave)) return
    nextSample.current = now + .2
    const smoke = smoky && scene.getObjectByName('VillagePlume')
    let current = 0
    for (let i = 0; i < VILLAGERS_DATA.length; i++) {
      if (!smoky) lastSeen.current[i] = -Infinity
      else if (smoke && nearPlume(VILLAGERS_DATA[i], smoke.instanceMatrix.array, smoke.count)) {
        lastSeen.current[i] = now
      }
      // Keep the gesture smooth between individual smoke particles.
      if (now - lastSeen.current[i] < 1.3) current |= 1 << i
    }
    if (current !== lastMask.current) {
      lastMask.current = current
      setMask(current)
    }
    if (current && now - lastCoughAudioRef.current > 3.6) {
      lastCoughAudioRef.current = now
      audioManager.playCoughSound()
    }
    const index = Math.floor(now / 2.5) % VILLAGERS_DATA.length
    if ((current || wave) && index !== rotation) setRotation(index)
  })

  const exposed = VILLAGERS_DATA.filter((_, i) => smoky && (mask & (1 << i)))
  const speaker = exposed.length ? exposed[rotation % exposed.length] : null
  return (
    <group name="VillagersGroup">
      {VILLAGERS_DATA.map((v, i) => (
        <SingleVillager key={v.id} data={v} qualityConfig={qualityConfig}
          isCoughing={smoky && Boolean(mask & (1 << i))} showCoughChip={v === speaker}
          speaking={speaking === i} reducedMotion={reducedMotion}
          isWaving={wave || (speaking === i && !reducedMotion)} showWaveChip={wave && i === rotation} />
      ))}
    </group>
  )
}
