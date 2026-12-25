import { TREE_POSITIONS, TRUNK_RADII } from '../world/trees'
export { TREE_POSITIONS }
import React, { useMemo, useEffect, useLayoutEffect, useRef } from 'react'
import * as THREE from 'three'
import { useFrame } from '@react-three/fiber'
import { useGame3D } from '../context/Game3DContext'
import { branchedTrunk, crown } from '../world/landscape'

const TREE_ROUND_TRUNK_GEO = branchedTrunk(TRUNK_RADII.round, 2.2, 1.05)
const TREE_ROUND_FOLIAGE_GEO = crown(1.38, 1.16, .96, .82)
const TREE_SLENDER_TRUNK_GEO = branchedTrunk(TRUNK_RADII.slender, 2.8, .6)
const TREE_SLENDER_FOLIAGE_GEO = crown(.91, 1.25, .55, 1.03)
const TREE_ACACIA_TRUNK_GEO = branchedTrunk(TRUNK_RADII.acacia, 2.4, 1.46)
const TREE_ACACIA_FOLIAGE_GEO = crown(1.52, .71, 1.35, .45)
;[
  TREE_ROUND_TRUNK_GEO,
  TREE_ROUND_FOLIAGE_GEO,
  TREE_SLENDER_TRUNK_GEO,
  TREE_SLENDER_FOLIAGE_GEO,
  TREE_ACACIA_TRUNK_GEO,
  TREE_ACACIA_FOLIAGE_GEO,
].forEach(g => {
  g.dispose = () => {}
})

function TreeArchetype({ trees, trunkGeo, foliageGeo, foliageColor, trunkHeight, foliageY, isShadows, windState }) {
  const { reducedMotion } = useGame3D()
  const trunkRef = useRef(null)
  const foliageRef = useRef(null)
  const shaderRef = useRef(null)
  const count = trees.length

  const foliageMaterial = useMemo(() => {
    const mat = new THREE.MeshStandardMaterial({
      color: foliageColor, vertexColors: true,
      roughness: 0.78
    })

    mat.onBeforeCompile = (shader) => {
      shader.uniforms.uWindTime = { value: 0 }
      shader.uniforms.uWindDir = { value: new THREE.Vector2(0.5, 0.8) }
      shader.uniforms.uWindSpeed = { value: 3.8 }

      shader.vertexShader = `
        uniform float uWindTime;
        uniform vec2 uWindDir;
        uniform float uWindSpeed;
      ` + shader.vertexShader

      shader.vertexShader = shader.vertexShader.replace(
        '#include <begin_vertex>',
        `
        #include <begin_vertex>
        vec4 wPos = modelMatrix * instanceMatrix * vec4(position, 1.0);
        float wave = sin((wPos.x * uWindDir.x + wPos.z * uWindDir.y) * 0.25 - uWindTime * (uWindSpeed * 0.4 + 1.0));
        float h = max(0.0, position.y);
        vec2 breeze = vec2(dot(uWindDir, normalize(instanceMatrix[0].xz)),
                           dot(uWindDir, normalize(instanceMatrix[2].xz)));
        transformed.xz += breeze * wave * h * 0.08;
        `
      )
      shaderRef.current = shader
    }

    return mat
  }, [foliageColor])

  useEffect(() => () => foliageMaterial.dispose(), [foliageMaterial])

  useLayoutEffect(() => {
    if (!trunkRef.current || !foliageRef.current || count === 0) return
    const dummy = new THREE.Object3D()

    trees.forEach((t, i) => {
      dummy.position.set(t.x, (trunkHeight * t.s) / 2, t.z)
      dummy.scale.set(t.s, t.s, t.s)
      dummy.rotation.set(0, i * 0.9 + t.x * 0.1, 0)
      dummy.updateMatrix()
      trunkRef.current.setMatrixAt(i, dummy.matrix)

      foliageRef.current.setColorAt(i, new THREE.Color().setHSL(.21 + .023 * Math.sin(t.x), .19, .84 + .1 * Math.sin(t.z)))
      dummy.position.set(t.x, foliageY * t.s, t.z)
      dummy.scale.set(t.s, t.s, t.s)
      dummy.updateMatrix()
      foliageRef.current.setMatrixAt(i, dummy.matrix)
    })

    trunkRef.current.instanceMatrix.needsUpdate = true
    foliageRef.current.instanceMatrix.needsUpdate = true
    foliageRef.current.instanceColor.needsUpdate = true
  }, [trees, count, trunkHeight, foliageY])

  useFrame(({ clock }) => {
    if (shaderRef.current) {
      shaderRef.current.uniforms.uWindTime.value = reducedMotion ? 0 : clock.elapsedTime
      const windRad = ((windState?.directionDeg ?? 75) * Math.PI) / 180
      shaderRef.current.uniforms.uWindDir.value.set(Math.sin(windRad), Math.cos(windRad))
      shaderRef.current.uniforms.uWindSpeed.value = windState?.speedMs ?? 3.8
    }
  })

  if (count === 0) return null

  return (
    <group>
      <instancedMesh
        ref={trunkRef}
        args={[trunkGeo, undefined, count]}
        dispose={null}
        castShadow={isShadows}
        receiveShadow={isShadows}
      >
        <meshStandardMaterial color="#543D2B" roughness={0.92} />
      </instancedMesh>
      <instancedMesh
        name="LayeredCanopy" ref={foliageRef}
        args={[foliageGeo, foliageMaterial, count]}
        dispose={null}
        castShadow={isShadows}
        receiveShadow={isShadows}
      />
    </group>
  )
}

function ProceduralTrees({ activeTrees, isShadows, windState }) {
  const roundTrees = useMemo(() => activeTrees.filter(t => t.type === 'round'), [activeTrees])
  const slenderTrees = useMemo(() => activeTrees.filter(t => t.type === 'slender'), [activeTrees])
  const acaciaTrees = useMemo(() => activeTrees.filter(t => t.type === 'acacia'), [activeTrees])

  return (
    <group name="ProceduralTreesVaried">
      <TreeArchetype
        trees={roundTrees}
        trunkGeo={TREE_ROUND_TRUNK_GEO}
        foliageGeo={TREE_ROUND_FOLIAGE_GEO}
        foliageColor="#79943c"
        trunkHeight={2.2}
        foliageY={3.1}
        isShadows={isShadows}
        windState={windState}
      />
      <TreeArchetype
        trees={slenderTrees}
        trunkGeo={TREE_SLENDER_TRUNK_GEO}
        foliageGeo={TREE_SLENDER_FOLIAGE_GEO}
        foliageColor="#889f4a"
        trunkHeight={2.8}
        foliageY={3.5}
        isShadows={isShadows}
        windState={windState}
      />
      <TreeArchetype
        trees={acaciaTrees}
        trunkGeo={TREE_ACACIA_TRUNK_GEO}
        foliageGeo={TREE_ACACIA_FOLIAGE_GEO}
        foliageColor="#697f34"
        trunkHeight={2.4}
        foliageY={3.0}
        isShadows={isShadows}
        windState={windState}
      />
    </group>
  )
}

export default function TreesInstanced() {
  const { qualityConfig, windState } = useGame3D()
  const isShadows = qualityConfig.shadows
  const maxCount = qualityConfig.treeCount || 26
  const activeTrees = useMemo(() => TREE_POSITIONS.slice(0, maxCount), [maxCount])

  return <ProceduralTrees activeTrees={activeTrees} isShadows={isShadows} windState={windState} />
}
