import { runs, discStart, strawSweep } from '../world/residue'
import React, { useLayoutEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { useGame3D } from '../context/Game3DContext'

const STUBBLE_ROWS_GEO = new THREE.CylinderGeometry(0.08, 0.12, 1, 4)
STUBBLE_ROWS_GEO.dispose = () => {}
const STUBBLE_ROWS_MAT = new THREE.MeshStandardMaterial({
  color: '#D4A359',
  roughness: 0.95
})
const STUBBLE_ROWS_BURNT_MAT = new THREE.MeshStandardMaterial({
  color: '#1C1B1A',
  roughness: 0.95
})

// Reuse one instanced mesh for loose residue across all passes. Fixed positions
// keep the same straw under the drill when pausing, scrubbing or replaying.
function LooseStraw({ progress, low }) {
  const mesh = useRef(null)
  const pieces = useMemo(() => {
    const count = low ? 120 : 300
    return runs.flatMap(run => Array.from({ length: count }, (_, i) => {
      const direction = Math.sign(run.to - run.x)
      const fraction = .015 + .97 * (i + .5) / count
      const across = ((i * .618034 + run.z) % 1) - .5
      return {
        run, direction, x: discStart(run) + fraction * (run.to - run.x),
        z: run.z + across * 3.45, angle: Math.sin(i * 47 + run.z),
        size: .38 + .14 * Math.sin(i * 31)
      }
    }))
  }, [low])

  useLayoutEffect(() => {
    const straw = new THREE.Object3D()
    pieces.forEach(({ run, x, z, direction, angle, size }, i) => {
      const swept = strawSweep(run, x, progress)
      const toss = 4 * swept * (1 - swept)
      straw.position.set(x + direction * .14 * swept, .074 + .17 * toss - .046 * swept, z + angle * .12 * swept)
      straw.rotation.set(0, angle * (1.35 - .9 * swept), .16 * angle * (1 - swept) + .42 * toss)
      straw.scale.set(size, .035 - .014 * swept, .055)
      straw.updateMatrix()
      mesh.current.setMatrixAt(i, straw.matrix)
    })
    mesh.current.instanceMatrix.needsUpdate = true
  }, [pieces, progress])

  return <instancedMesh ref={mesh} args={[null, null, pieces.length]} frustumCulled={false}>
    <boxGeometry />
    <meshStandardMaterial color="#d6ae60" roughness={1} />
  </instancedMesh>
}

export default function StubbleRows() {
  const { quality, isFieldBurnt, harvestState, activeAlternative, alternativeProgress } = useGame3D()
  const meshRef = useRef(null)

  // Stubble only appears as crop is harvested
  const isVisible = harvestState === 'harvested' || harvestState === 'harvesting'

  const drilling = activeAlternative === 'happy_seeder' && !isFieldBurnt
  // Rows configuration: field zone in front of player start [0, 0, 8]
  const rows = quality === 'high' ? 14 : 8
  const cols = quality === 'high' ? 16 : 10
  const count = rows * cols

  useLayoutEffect(() => {
    if (!meshRef.current) return
    const dummy = new THREE.Object3D()
    let idx = 0

    const xStart = -25
    const zStart = 6
    const xStep = 30 / rows
    const zStep = 28 / cols

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const x = xStart + r * xStep + (Math.sin(r + c) * 0.2)
        const z = zStart + c * zStep + (Math.cos(r * 2 + c) * 0.2)
        const height = (isFieldBurnt ? 0.18 : 0.38) + (Math.sin(r * 3 + c) * 0.08)

        dummy.position.set(x, height / 2, z)
        dummy.scale.set(0.2, height, 0.2)
        dummy.rotation.y = (r * 0.4 + c * 0.7)
        dummy.updateMatrix()

        meshRef.current.setMatrixAt(idx, dummy.matrix)
        idx++
      }
    }
    meshRef.current.instanceMatrix.needsUpdate = true
  }, [rows, cols, isFieldBurnt, isVisible, drilling])

  if (!isVisible) return null
  if (drilling) return <LooseStraw progress={alternativeProgress} low={quality === 'low'} />

  return (
    <instancedMesh
      dispose={null}
      ref={meshRef}
      args={[STUBBLE_ROWS_GEO, isFieldBurnt ? STUBBLE_ROWS_BURNT_MAT : STUBBLE_ROWS_MAT, count]}
      castShadow={quality === 'high'}
      receiveShadow={false}
    />
  )
}
