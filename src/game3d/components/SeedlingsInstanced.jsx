import { runs, discStart, ease } from '../world/residue'
import React, { useLayoutEffect, useRef } from 'react'
import * as THREE from 'three'
import { useGame3D } from '../context/Game3DContext'

const SEEDLING_GEO = new THREE.ConeGeometry(0.16, 0.48, 5)
SEEDLING_GEO.dispose = () => {}
const SEEDLING_MAT = new THREE.MeshStandardMaterial({
  color: '#43A047',
  roughness: 0.55,
  metalness: 0.08,
  emissive: '#1B5E20',
  emissiveIntensity: 0.25
})

export default function SeedlingsInstanced() {
  const { activeAlternative, alternativeProgress, isFieldBurnt, quality, showComparison } = useGame3D()
  const meshRef = useRef(null)
  const isHigh = quality !== 'low'
  const steps = isHigh ? 18 : 10
  const count = steps * runs.length * 5
  const isVisible = !isFieldBurnt && activeAlternative === 'happy_seeder'

  // Time-lapse germination follows the five discs, including the return pass.
  useLayoutEffect(() => {
    if (!meshRef.current) return
    const dummy = new THREE.Object3D()
    let idx = 0
    for (const run of runs) {
      for (let step = 0; step < steps; step++) {
        const fraction = (step + .5) / steps
        const planted = run.start + fraction * (run.end - run.start)
        const growth = showComparison ? 1 : ease((alternativeProgress - planted - .025) / .12)
        if (!growth) continue
        for (let disc = -2; disc <= 2; disc++) {
          const height = growth * (.65 + .14 * Math.sin(step + disc))
          dummy.position.set(discStart(run) + fraction * (run.to - run.x), .04 + height * .24, run.z + disc * .4)
          dummy.scale.set(.38 * growth, height, .38 * growth)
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
      castShadow={isHigh}
      receiveShadow={false}
      name="SeedlingsInstanced"
    />
  )
}
