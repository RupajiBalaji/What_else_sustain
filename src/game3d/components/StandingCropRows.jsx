import { cutterZ, inFinalPass } from '../world/harvest'
import React, { useMemo, useLayoutEffect, useEffect, useRef } from 'react'
import * as THREE from 'three'
import { useFrame } from '@react-three/fiber'
import { useGame3D } from '../context/Game3DContext'

const _cropDummy = new THREE.Object3D()
const _colorDummy = new THREE.Color()

/**
 * Creates an instanced 3D crop stalk cluster (volumetric cylindrical stalks with angled tillers)
 * with a natural vertical color gradient: deep root/stalk green -> rich vibrant leaf green -> golden wheat/paddy ear tips.
 */
function createCropClusterGeometry(soilHealth = 70) {
  // 3 volumetric stalks (central main stem and two angled tillers)
  const g1 = new THREE.CylinderGeometry(0.018, 0.035, 1.35, 5, 2)
  g1.translate(0, 0.675, 0)

  const g2 = new THREE.CylinderGeometry(0.015, 0.028, 1.25, 5, 2)
  g2.rotateZ(0.12)
  g2.rotateY(Math.PI / 3)
  g2.translate(0.06, 0.625, 0.04)

  const g3 = new THREE.CylinderGeometry(0.015, 0.028, 1.25, 5, 2)
  g3.rotateZ(-0.12)
  g3.rotateY(-Math.PI / 3)
  g3.translate(-0.06, 0.625, -0.04)

  const p1 = g1.attributes.position.array
  const p2 = g2.attributes.position.array
  const p3 = g3.attributes.position.array
  const n1 = g1.attributes.normal.array
  const n2 = g2.attributes.normal.array
  const n3 = g3.attributes.normal.array

  const totalVerts = (p1.length + p2.length + p3.length) / 3
  const positions = new Float32Array(totalVerts * 3)
  const normals = new Float32Array(totalVerts * 3)
  const colors = new Float32Array(totalVerts * 3)

  positions.set(p1)
  positions.set(p2, p1.length)
  positions.set(p3, p1.length + p2.length)

  normals.set(n1)
  normals.set(n2, n1.length)
  normals.set(n3, n1.length + n2.length)

  const indices = []
  const idx1 = g1.index.array
  const idx2 = g2.index.array
  const idx3 = g3.index.array
  for (let i = 0; i < idx1.length; i++) indices.push(idx1[i])
  let off = g1.attributes.position.count
  for (let i = 0; i < idx2.length; i++) indices.push(idx2[i] + off)
  off += g2.attributes.position.count
  for (let i = 0; i < idx3.length; i++) indices.push(idx3[i] + off)

  // Color modulation by soil health
  const healthT = Math.max(0.2, Math.min(1.0, soilHealth / 100))
  const cBase = new THREE.Color().lerpColors(new THREE.Color('#4E342E'), new THREE.Color('#1B5E20'), healthT)
  const cMid = new THREE.Color().lerpColors(new THREE.Color('#558B2F'), new THREE.Color('#388E3C'), healthT)
  const cTip = new THREE.Color().lerpColors(new THREE.Color('#FFF59D'), new THREE.Color('#FBC02D'), healthT)
  const finalCol = new THREE.Color()

  for (let i = 0; i < totalVerts; i++) {
    const y = positions[i * 3 + 1]
    const t = Math.max(0, Math.min(1.0, y / 1.35))

    if (t < 0.45) {
      finalCol.lerpColors(cBase, cMid, t / 0.45)
    } else {
      finalCol.lerpColors(cMid, cTip, (t - 0.45) / 0.55)
    }

    colors[i * 3] = finalCol.r
    colors[i * 3 + 1] = finalCol.g
    colors[i * 3 + 2] = finalCol.b
  }

  const merged = new THREE.BufferGeometry()
  merged.setAttribute('position', new THREE.BufferAttribute(positions, 3))
  merged.setAttribute('normal', new THREE.BufferAttribute(normals, 3))
  merged.setAttribute('color', new THREE.BufferAttribute(colors, 3))
  merged.setIndex(indices)


  g1.dispose()
  g2.dispose()
  g3.dispose()

  return merged
}

/**
 * Creates short, dried stubble 3D stalk geometry for the harvested field.
 */
function createStubbleGeometry(low) {
  const g1 = new THREE.CylinderGeometry(0.025, 0.038, 0.3, low ? 3 : 5, 1, low)
  g1.translate(0, 0.15, 0)
  const g2 = new THREE.CylinderGeometry(0.02, 0.03, 0.26, low ? 3 : 5, 1, low)
  g2.rotateZ(0.15)
  g2.translate(0.05, 0.13, 0.02)

  const p1 = g1.attributes.position.array
  const p2 = g2.attributes.position.array
  const n1 = g1.attributes.normal.array
  const n2 = g2.attributes.normal.array

  const totalVerts = (p1.length + p2.length) / 3
  const positions = new Float32Array(totalVerts * 3)
  const normals = new Float32Array(totalVerts * 3)
  const colors = new Float32Array(totalVerts * 3)

  positions.set(p1)
  positions.set(p2, p1.length)
  normals.set(n1)
  normals.set(n2, n1.length)

  const indices = []
  for (let i = 0; i < g1.index.array.length; i++) indices.push(g1.index.array[i])
  const off = g1.attributes.position.count
  for (let i = 0; i < g2.index.array.length; i++) indices.push(g2.index.array[i] + off)

  const cBase = new THREE.Color('#5D4037')
  const cTip = new THREE.Color('#d8a754')
  const finalCol = new THREE.Color()

  for (let i = 0; i < totalVerts; i++) {
    const y = positions[i * 3 + 1]
    const t = Math.max(0, Math.min(1.0, y / 0.3))
    finalCol.lerpColors(cBase, cTip, t)
    colors[i * 3] = finalCol.r
    colors[i * 3 + 1] = finalCol.g
    colors[i * 3 + 2] = finalCol.b
  }

  const merged = new THREE.BufferGeometry()
  merged.setAttribute('position', new THREE.BufferAttribute(positions, 3))
  merged.setAttribute('normal', new THREE.BufferAttribute(normals, 3))
  merged.setAttribute('color', new THREE.BufferAttribute(colors, 3))
  merged.setIndex(indices)


  g1.dispose()
  g2.dispose()
  return merged
}

function StubbleField({ cropData, count, isShadows, low }) {
  const stubbleRef = useRef(null)
  const geo = useMemo(() => createStubbleGeometry(low), [low])
  const mat = useMemo(() => new THREE.MeshStandardMaterial({
    vertexColors: true, roughness: .9, side: THREE.DoubleSide
  }), [])
  useEffect(() => () => geo.dispose(), [geo])
  useEffect(() => () => mat.dispose(), [mat])

  useLayoutEffect(() => {
    if (!stubbleRef.current) return
    cropData.forEach((item, i) => {
      _cropDummy.position.set(item.x, 0, item.z)
      _cropDummy.rotation.set(0, item.rotY, 0)
      _cropDummy.scale.set(item.scale, item.scale * 0.9, item.scale)
      _cropDummy.updateMatrix()
      stubbleRef.current.setMatrixAt(i, _cropDummy.matrix)
    })
    stubbleRef.current.instanceMatrix.needsUpdate = true
  }, [cropData])

  return (
    <instancedMesh
      ref={stubbleRef}
      args={[geo, mat, count]}
      castShadow={isShadows}
      receiveShadow={isShadows}
      name="HarvestedStubbleRows"
    />
  )
}

export default function StandingCropRows() {
  const { qualityConfig, windState, harvestState, getHarvestProgress, persistentState } = useGame3D()
  const isShadows = qualityConfig.shadows
  const meshRef = useRef(null)
  const shaderRef = useRef(null)

  const soilHealth = persistentState?.soilHealth ?? 70

  // Distinct row & column counts with dense furrow coverage (single instanced draw call)
  const rows = qualityConfig.tier === 'high' ? 30 : qualityConfig.tier === 'medium' ? 22 : 14
  const cols = qualityConfig.tier === 'high' ? 34 : qualityConfig.tier === 'medium' ? 24 : 16


  // Release the previous season's buffers when soil health or the phase changes.
  const standing = harvestState !== 'harvested'
  const geometry = useMemo(() => standing ? createCropClusterGeometry(soilHealth) : null, [standing, soilHealth])
  useEffect(() => () => geometry?.dispose(), [geometry])

  // Agricultural Furrows layout with visible 1.1m row spacing
  const cropData = useMemo(() => {
    const items = []
    const xStart = -28.0
    const zStart = 6.0
    const xRange = 26.0
    const zRange = 28.0
    const xStep = xRange / rows
    const zStep = zRange / cols
    const heightMult = 0.75 + (soilHealth / 100) * 0.35

    // 3 distinct green shades for varied natural field canopy
    const greenShades = [
      new THREE.Color('#FFFFFF'), // Standard natural
      new THREE.Color('#E8F5E9'), // Slightly softer/fresher
      new THREE.Color('#FFFDE7')  // Golden-tinted mature
    ]

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        // Furrow row line with small natural organic jitter along the furrow
        const x = xStart + r * xStep + (Math.sin(r * 4 + c) * 0.08)
        const z = zStart + c * zStep + (Math.cos(r + c * 3) * 0.12)
        const rotY = (r * 0.35 + c * 0.6)
        const baseScale = 0.95 + (Math.sin(r * 2 + c * 3) * 0.15)
        const scale = baseScale * heightMult
        const shadeIndex = (r + c * 2) % 3

        items.push({ x, z, scale, rotY, shade: greenShades[shadeIndex] })
      }
    }
    // Denser seed heads only in the strip seen close-up during the pass.
    if (harvestState === 'harvesting') {
      const strip = items.filter(inFinalPass)
      for (const plant of strip) {
        for (let j = 1; j <= 5; j++) {
          const x = plant.x + Math.sin(plant.z + j * 2.4) * 0.42
          const z = plant.z + Math.cos(plant.x + j * 2.4) * 0.45
          if (inFinalPass({ x })) items.push({ ...plant, x, z, rotY: plant.rotY + j })
        }
      }
    }
    return items.sort((a, b) => Number(inFinalPass(b)) - Number(inFinalPass(a)) || b.z - a.z)
  }, [rows, cols, soilHealth, harvestState])

  const count = cropData.length
  useEffect(() => {
    if (typeof window !== 'undefined') {
      if (!window.__wes_debug) window.__wes_debug = {}
      window.__wes_debug.getCropStats = () => ({
        tier: qualityConfig.tier,
        count,
        rows,
        cols,
        harvestState,
        isInstancedMeshMounted: Boolean(meshRef.current)
      })
    }
  }, [qualityConfig.tier, count, rows, cols, harvestState])

  // Instance transforms and tinting
  useLayoutEffect(() => {
    if (!meshRef.current) return

    meshRef.current.count = count
    cropData.forEach((item, i) => {
      _cropDummy.position.set(item.x, 0, item.z)
      _cropDummy.rotation.set(0, item.rotY, 0)
      _cropDummy.scale.set(item.scale, item.scale, item.scale)
      _cropDummy.updateMatrix()
      meshRef.current.setMatrixAt(i, _cropDummy.matrix)
      meshRef.current.setColorAt(i, item.shade)
    })

    meshRef.current.instanceMatrix.needsUpdate = true
    if (meshRef.current.instanceColor) {
      meshRef.current.instanceColor.needsUpdate = true
    }
  }, [cropData, count, harvestState])

  // Wind sway vertex shader
  const material = useMemo(() => {
    const mat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.85,
      metalness: 0.02,
      side: THREE.DoubleSide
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
        // Natural wind sway flexing from base to tip
        vec4 wPos = modelMatrix * instanceMatrix * vec4(position, 1.0);
        float wavePhase = (wPos.x * uWindDir.x + wPos.z * uWindDir.y) * 0.45;
        float wave = sin(wavePhase - uWindTime * (uWindSpeed * 0.9 + 1.2));
        float hFactor = pow(max(0.0, position.y / 1.35), 1.6);
        transformed.x += uWindDir.x * wave * hFactor * 0.28;
        transformed.z += uWindDir.y * wave * hFactor * 0.28;
        `
      )
      shaderRef.current = shader
    }

    return mat
  }, [])

  // Animate wind shader and combine harvester cut
  useFrame(({ clock }) => {
    if (harvestState === 'harvested') return

    if (shaderRef.current) {
      const t = clock.getElapsedTime()
      shaderRef.current.uniforms.uWindTime.value = t
      const windRad = ((windState?.directionDeg ?? 75) * Math.PI) / 180
      shaderRef.current.uniforms.uWindDir.value.set(Math.sin(windRad), Math.cos(windRad))
      shaderRef.current.uniforms.uWindSpeed.value = windState?.speedMs ?? 3.8
    }

    // The uncut strip is sorted far to near, so no matrix uploads are needed.
    if (harvestState === 'harvesting' && meshRef.current) {
      const edge = cutterZ(getHarvestProgress())
      let remaining = 0
      while (remaining < count && inFinalPass(cropData[remaining]) && cropData[remaining].z > edge) remaining++
      meshRef.current.count = remaining
    }
  })

  // The instanced meshes own their instance buffers.
  useEffect(() => {
    return () => {
      material.dispose()
    }
  }, [material])

  return <>
    {harvestState !== 'standing' && <StubbleField low={qualityConfig.tier === 'low'} cropData={cropData} count={count} isShadows={isShadows} />}
    {harvestState !== 'harvested' && (
      <instancedMesh
        ref={meshRef}
        args={[geometry, material, count]}
        castShadow={isShadows}
        receiveShadow={isShadows}
        name="StandingCropRowsInstanced"
      />
    )}
  </>
}
