import { runs, discStart, discOffsets, seedGrowth } from '../world/residue'
import React, { useLayoutEffect, useRef } from 'react'
import * as THREE from 'three'
import { useGame3D } from '../context/Game3DContext'

const SEEDLING_GEO = new THREE.ConeGeometry(0.16, 0.48, 5)
SEEDLING_GEO.dispose = () => {}
const SEEDLING_MAT = new THREE.MeshStandardMaterial({
  color: '#86c94b',
  roughness: 0.55,
  metalness: 0.08,
  emissive: '#43701a',
  emissiveIntensity: 0.25
})

export default function SeedlingsInstanced() {
  const { activeAlternative, alternativeProgress, isFieldBurnt, quality, showComparison } = useGame3D()
  const meshRef = useRef(null)
  const isHigh = quality !== 'low'
  const steps = isHigh ? 70 : 48
  const count = steps * runs.length * discOffsets.length
  const isVisible = !isFieldBurnt && activeAlternative === 'happy_seeder'

  // Time-lapse germination follows the drill discs, including the return pass.
  useLayoutEffect(() => {
    if (!meshRef.current) return
    const dummy = new THREE.Object3D()
    let idx = 0
    for (const run of runs) {
      for (let step = 0; step < steps; step++) {
        const fraction = (step + .5) / steps
        const planted = run.start + fraction * (run.end - run.start)
        const growth = showComparison ? 1 : seedGrowth(alternativeProgress, planted)
        if (!growth) continue
        for (const disc of discOffsets) {
          const height = growth * (.88 + .14 * Math.sin(step + disc))
          dummy.position.set(discStart(run) + fraction * (run.to - run.x), .04 + height * .24, run.z + disc)
          dummy.scale.set(.87 * growth, height, .87 * growth)
          dummy.rotation.set(0, step, .1 * Math.sin(step + disc))
          dummy.updateMatrix()
          meshRef.current.setMatrixAt(idx++, dummy.matrix)
        }
      }
    }
    meshRef.current.count = idx
    meshRef.current.instanceMatrix.needsUpdate = true
  }, [isVisible, steps, showComparison, alternativeProgress])

  if (!isVisible) return null

  return (
    <instancedMesh
      dispose={null} frustumCulled={false}
      ref={meshRef}
      args={[SEEDLING_GEO, SEEDLING_MAT, count]}
      castShadow={false}
      receiveShadow={false}
      name="SeedlingsInstanced"
    />
  )
}
