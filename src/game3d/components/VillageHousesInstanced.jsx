import React, { useMemo, useEffect, useLayoutEffect, useRef } from 'react'
import * as THREE from 'three'
import { useGame3D } from '../context/Game3DContext'
import { houseSize } from '../world/landscape'
import { createVillageHome } from '../world/villageHome'
import { VILLAGE_HOUSES_LAYOUT, VILLAGE_COLLIDERS_LAYOUT } from '../world/layout'

export const VILLAGE_HOUSES_DATA = VILLAGE_HOUSES_LAYOUT
export const VILLAGE_COLLIDERS = VILLAGE_COLLIDERS_LAYOUT

function HouseBatch({ variant, quality }) {
  const batch = useRef(null)
  const detailed = quality.tier !== 'low'
  const geometry = useMemo(() => createVillageHome(variant, detailed), [variant, detailed])
  useEffect(() => () => geometry.dispose(), [geometry])
  const houses = useMemo(() => VILLAGE_HOUSES_DATA.filter(h => h.variant === variant), [variant])
  useLayoutEffect(() => {
    const size = geometry.boundingBox.getSize(new THREE.Vector3())
    const dummy = new THREE.Object3D()
    houses.forEach((h, i) => {
      dummy.position.set(h.x, 0, h.z)
      dummy.rotation.y = h.rot
      dummy.scale.fromArray(houseSize(h)).divide(size)
      dummy.updateMatrix()
      batch.current.setMatrixAt(i, dummy.matrix)
    })
    batch.current.instanceMatrix.needsUpdate = true
    batch.current.computeBoundingSphere()
  }, [geometry, houses])

  return (
    <instancedMesh ref={batch} name="VillageHomes" args={[undefined, undefined, houses.length]}
      castShadow={quality.shadows} receiveShadow={quality.shadows}>
      <primitive object={geometry} attach="geometry" />
      <meshStandardMaterial vertexColors roughness={.91} />
    </instancedMesh>
  )
}

export default function VillageHousesInstanced() {
  const { qualityConfig } = useGame3D()
  return (
    <group name="VillageCourtyards">
      {[1, 2, 3].map(variant => <HouseBatch key={variant} variant={variant} quality={qualityConfig} />)}
    </group>
  )
}
