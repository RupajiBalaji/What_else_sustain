import React, { useMemo, useRef } from 'react'
import * as THREE from 'three'
import { useFrame } from '@react-three/fiber'
import { useGame3D } from '../context/Game3DContext'

const MIST_PARTICLE_COUNT = 80
const _mistDummy = new THREE.Object3D()

export default function CompostSprayEffect() {
  const { activeAlternative, pileTourRef, reducedMotion, qualityConfig } = useGame3D()
  const mistMeshRef = useRef(null)

  const isActive = activeAlternative === 'compost'

  // Pooled particle buffer (zero allocations in useFrame, capped at 80)
  const mistParticles = useMemo(() => {
    return Array.from({ length: MIST_PARTICLE_COUNT }, () => ({
      x: 0,
      y: -10,
      z: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      life: Math.random() * 0.7,
      maxLife: 0.55 + Math.random() * 0.25,
      active: false
    }))
  }, [])

  useFrame((_, delta) => {
    if (!mistMeshRef.current || !isActive) return
    const tour = pileTourRef?.current
    const currentPile = tour?.piles?.[tour.currentIndex] || tour?.piles?.[tour.piles.length - 1]
    const effectsDisabled = typeof window !== 'undefined' && Boolean(window.__wes_debug?.disableTourEffects)
    const isSpraying = Boolean(!effectsDisabled && tour?.active && tour?.isSpraying && currentPile)
    const origin = tour?.sprayOrigin || tour?.handPos

    const limit = reducedMotion ? 12 : qualityConfig.tier === 'low' ? 36 : MIST_PARTICLE_COUNT
    mistMeshRef.current.count = limit
    for (let i = 0; i < limit; i++) {
      const p = mistParticles[i]
      p.life += delta

      if (!p.active && isSpraying) {
        p.life = p.maxLife
      }

      if (p.life >= p.maxLife) {
        if (isSpraying && origin && currentPile) {
          p.x = origin[0] + (Math.random() - 0.5) * 0.08
          p.y = origin[1] + (Math.random() - 0.5) * 0.08
          p.z = origin[2] + (Math.random() - 0.5) * 0.08

          const targetX = currentPile.x + (Math.random() - 0.5) * 0.65
          const targetY = 0.85 + (Math.random() - 0.5) * 0.35
          const targetZ = currentPile.z + (Math.random() - 0.5) * 0.65
          const invT = 1 / p.maxLife

          p.vx = (targetX - p.x) * invT
          p.vy = (targetY - p.y) * invT + 4.9 * p.maxLife
          p.vz = (targetZ - p.z) * invT
          p.life = 0
          p.active = true
        } else {
          p.active = false
        }
      }

      if (p.active) {
        const dt = Math.min(delta, p.life)
        p.x += p.vx * dt
        p.y += p.vy * dt - 4.9 * dt * dt
        p.vy -= 9.8 * dt
        p.z += p.vz * dt
        const prog = Math.min(1, p.life / p.maxLife)
        const scale = .085 + .1 * Math.sin(Math.PI * prog)
        _mistDummy.position.set(p.x, p.y, p.z)
        _mistDummy.scale.set(scale, scale, scale)
      } else {
        _mistDummy.position.set(0, -20, 0)
        _mistDummy.scale.set(0, 0, 0)
      }
      _mistDummy.updateMatrix()
      mistMeshRef.current.setMatrixAt(i, _mistDummy.matrix)
    }

    mistMeshRef.current.instanceMatrix.needsUpdate = true

    if (typeof window !== 'undefined' && currentPile) {
      if (!window.__wes_alt_targets) window.__wes_alt_targets = {}
      window.__wes_alt_targets.compost = {
        x: currentPile.x,
        y: 0.9,
        z: currentPile.z,
        halfW: 1.8,
        halfH: 1.2,
        halfD: 1.8
      }
    }
  })

  if (!isActive) return null

  return (
    <group name="CompostSpraySystem">
      <instancedMesh
        ref={mistMeshRef}
        args={[undefined, undefined, MIST_PARTICLE_COUNT]}
        frustumCulled={false}
      >
        <sphereGeometry args={[0.3, 6, 6]} />
        <meshBasicMaterial
          color="#b2e4f1"
          transparent
          opacity={0.68}
          depthWrite={false}
        />
      </instancedMesh>
    </group>
  )
}
