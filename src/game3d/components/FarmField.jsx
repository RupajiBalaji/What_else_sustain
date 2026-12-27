import { field } from '../world/residue'
import React, { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { useFrame } from '@react-three/fiber'
import { createHills, createGroundGrid } from '../world/landscape'
import { VILLAGE_HOUSES_LAYOUT } from '../world/layout'
import { useGame3D } from '../context/Game3DContext'

/**
 * Custom Animated Water Shader for Irrigation Canal
 * Features flowing normal ripples, fresnel rim glow, shoreline foam, and sky tint.
 */
function CanalWater({ windState, qualityConfig, reducedMotion }) {
  const meshRef = useRef(null)

  const waterMaterial = useMemo(() => {
    return new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uWindDir: { value: new THREE.Vector2(0.5, 0.8) },
        uWindSpeed: { value: 3.8 },
        uSkyColor: { value: new THREE.Color('#FFE0B2') }, // Golden-hour sky reflection
        uWaterColor: { value: new THREE.Color('#305e60') }, // River deep blue
        uShallowColor: { value: new THREE.Color('#71978a') }, // Shallow sunlit water
        uFoamColor: { value: new THREE.Color('#FFFFFF') } // Bank foam
      },
      vertexShader: `
        uniform float uTime;
        uniform vec2 uWindDir;
        uniform float uWindSpeed;
        varying vec2 vUv;
        varying vec3 vWorldPos;
        varying vec3 vNormal;

        void main() {
          vUv = uv;
          vec4 worldPos = modelMatrix * vec4(position, 1.0);

          // Flowing ripple displacement along wind vector
          float waveSpeed = uTime * (uWindSpeed * 0.4 + 0.8);
          float wave1 = sin(dot(worldPos.xz, uWindDir) * 1.8 + waveSpeed) * 0.05;
          float wave2 = cos(worldPos.x * 1.5 - worldPos.z * 1.2 + waveSpeed * 1.3) * 0.03;
          worldPos.y += (wave1 + wave2) * 0.32;

          vWorldPos = worldPos.xyz;
          vNormal = normalize(vec3(-wave1 * 0.8, 1.0, -wave2 * 0.8));

          gl_Position = projectionMatrix * viewMatrix * worldPos;
        }
      `,
      fragmentShader: `
        uniform vec3 uSkyColor;
        uniform vec3 uWaterColor;
        uniform vec3 uShallowColor;
        uniform vec3 uFoamColor;
        varying vec2 vUv;
        varying vec3 vWorldPos;
        varying vec3 vNormal;

        void main() {
          vec3 viewDir = normalize(cameraPosition - vWorldPos);
          float fresnel = pow(1.0 - max(0.0, dot(viewDir, vNormal)), 3.5);

          // Blend water body from deep to shallow
          vec3 waterCol = mix(uWaterColor, uShallowColor, pow(abs(vUv.x * 2.0 - 1.0), 3.0));

          // Add golden-hour sky reflection at grazing angles
          vec3 reflected = mix(waterCol, uSkyColor, fresnel * 0.75);

          // Shoreline foam lines along canal banks (edges at uv.x ~ 0 and ~ 1)
          float edgeDist = min(vUv.x, 1.0 - vUv.x);
          float foam = (1.0 - smoothstep(0.005, 0.05, edgeDist)) * 0.28;

          vec3 finalColor = mix(reflected, uFoamColor, foam);
          gl_FragColor = vec4(finalColor, 0.94);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }
      `,
      transparent: true,
      side: THREE.DoubleSide,
      depthWrite: false
    })
  }, [])

  useEffect(() => () => waterMaterial.dispose(), [waterMaterial])

  useFrame((_, delta) => {
    if (!waterMaterial.uniforms) return
    if (reducedMotion || qualityConfig.waterShader === 'simple') return
    waterMaterial.uniforms.uTime.value += Math.min(delta, 0.1)

    const windRad = ((windState?.directionDeg ?? 75) * Math.PI) / 180
    waterMaterial.uniforms.uWindDir.value.set(Math.sin(windRad), Math.cos(windRad))
    waterMaterial.uniforms.uWindSpeed.value = windState?.speedMs ?? 3.8
  })

  return (
    <mesh
      name="CanalWater"
      ref={meshRef}
      rotation={[-Math.PI / 2, 0, 0]}
      position={[0, 0.045, 0]}
      material={waterMaterial}
    >
      <planeGeometry args={[11.5, 140, ...qualityConfig.canalSegments]} />
    </mesh>
  )
}

// One tile per surface. Seeded marks stay in place across burns and rewinds.
function useSurface(road = false) {
  const texture = useMemo(() => {
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = 256
    const ctx = canvas.getContext('2d')
    let seed = 71
    const random = () => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
      return seed / 4294967296
    }
    ctx.fillStyle = road ? '#b89063' : '#efefef'
    ctx.fillRect(0, 0, 256, 256)
    if (road) {
      for (const x of [66, 190]) {
        const rut = ctx.createLinearGradient(x - 24, 0, x + 24, 0)
        rut.addColorStop(0, 'transparent')
        rut.addColorStop(.5, 'rgba(72,43,25,.36)')
        rut.addColorStop(1, 'transparent')
        ctx.fillStyle = rut
        ctx.fillRect(x - 24, 0, 48, 256)
        ctx.strokeStyle = 'rgba(78,46,26,.32)'
        ctx.lineWidth = 3
        for (let y = 2; y < 256; y += 16) {
          ctx.beginPath()
          ctx.moveTo(x - 13, y)
          ctx.lineTo(x, y + 8)
          ctx.lineTo(x + 13, y)
          ctx.stroke()
        }
      }
    }
    for (let i = 0; i < 11000; i++) {
      ctx.fillStyle = random() < .5 ? 'rgba(55,36,21,.15)' : 'rgba(255,251,228,.32)'
      ctx.fillRect(random() * 256, random() * 256, 1 + random() * 2, i % 10 ? 1 : 4)
    }
    const tex = new THREE.CanvasTexture(canvas)
    tex.colorSpace = THREE.SRGBColorSpace
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping
    tex.repeat.set(road ? 1 : 28, road ? 14 : 28)
    return tex
  }, [road])
  useEffect(() => () => texture.dispose(), [texture])
  return texture
}

// Keep the tracks straight while the soft soil breaks up along both shoulders.
function trackGeometry(width, length, segments) {
  const geo = new THREE.PlaneGeometry(width, length, 4, segments)
  const pos = geo.attributes.position
  const colors = new Float32Array(pos.count * 3)
  for (let i = 0; i < pos.count; i++) {
    const edge = Math.abs(pos.getX(i)) > width * .4
    const variation = Math.sin(i * 7.7) * .12 + Math.cos(i * 2.02) * .07
    if (edge) pos.setX(i, pos.getX(i) + variation)
    const tone = edge ? .66 + variation : 1 + variation * .25
    colors.set([tone, tone, tone], i * 3)
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3))
  return geo
}

export default function FarmField() {
  const { qualityConfig, isFieldBurnt, windState, reducedMotion } = useGame3D()
  const isShadows = qualityConfig.shadows
  const treadTexture = useSurface(true)
  const soil = useSurface()

  const road = useMemo(() => trackGeometry(6.5, 90, 100), [])
  const path = useMemo(() => {
    const geo = trackGeometry(4.5, 42, 52)
    const uv = geo.attributes.uv
    // Match the ground's five-unit tiles without uploading a second texture.
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 4.5 / 140, uv.getY(i) * 42 / 140)
    return geo
  }, [])

  // Subdivided ground geometry with procedural vertex colors and contact ambient occlusion
  const groundGeometry = useMemo(() => {
    const geo = createGroundGrid(qualityConfig.groundSegments)
    const count = geo.attributes.position.count
    const colors = new Float32Array(count * 3)
    const pos = geo.attributes.position

    const c1 = new THREE.Color()
    const c2 = new THREE.Color()
    const finalColor = new THREE.Color()

    for (let i = 0; i < count; i++) {
      const x = pos.getX(i)
      const y = pos.getY(i) // In PlaneGeometry (XY) before -PI/2 X-rotation
      const worldZ = -y // After -PI/2 X-rotation, -y is world Z

      // Natural multi-frequency soil variation
      const n1 = Math.sin(x * 0.14) * Math.cos(y * 0.16)
      const n2 = Math.sin(x * 0.045 + y * 0.055) * 0.5
      const n3 = Math.cos(x * 0.28 - y * 0.22) * 0.25
      const t = THREE.MathUtils.clamp((n1 + n2 + n3 + 1.0) * 0.5, 0, 1)

      // Cultivated crop field boundary (X: -30 to 2, Z: 5 to 36)
      const isInsideField = x >= field.west && x <= field.east && worldZ >= field.south && worldZ <= field.north
      const distToBorder = Math.hypot(Math.max(-30 - x, 0, x - 2), Math.max(5 - worldZ, 0, worldZ - 36))

      // Faked ambient occlusion near farmhouse (X: 18, Z: -12) and village (Z: 44)
      const distToHouse = Math.sqrt(Math.pow(x - 18, 2) + Math.pow(worldZ - (-12), 2))
      const houseAO = distToHouse < 7.0 ? Math.max(0.65, distToHouse / 7.0) : 1.0

      // Keep the verges and the village intact when the cultivated field chars.
      c1.set(isFieldBurnt ? '#181615' : '#593921')
      c2.set(isFieldBurnt ? '#383230' : '#855c38')
      finalColor.lerpColors(c1, c2, t)
      if (isInsideField) {
        finalColor.multiplyScalar(.94 + .1 * Math.cos(x * 2.1 + .1 * Math.sin(y)))
      } else {
        c1.set('#52662c').lerp(c2.set('#90984f'), t)
        const lane = Math.abs(worldZ - 39.2 - .6 * Math.sin(x * .32))
        if (x > -21 && x < 28) c1.lerp(c2.set('#a88759'), 1 - THREE.MathUtils.smoothstep(lane, .75, 2.5))
        if (worldZ > 36 && worldZ < 63) {
          // Packed yards feather into the lane. Darken the ground against the walls.
          for (const h of VILLAGE_HOUSES_LAYOUT) {
            const dx = x - h.x
            const dz = worldZ - h.z
            if (Math.abs(dx) > 6 || Math.abs(dz) > 6) continue
            const yard = Math.hypot(dx, dz + 1)
            c1.lerp(c2.set('#af9067'), 1 - THREE.MathUtils.smoothstep(yard, 3, 5.6))
            c1.multiplyScalar(.55 + .45 * THREE.MathUtils.smoothstep(Math.hypot(dx, dz), 2, 4))
          }
        }
        finalColor.lerp(c1, THREE.MathUtils.smoothstep(distToBorder, 0, 2.4))
      }

      // Apply ambient occlusion contact darkening
      finalColor.multiplyScalar(houseAO)

      // Micro-grain tactile ground jitter
      const jitter = Math.sin(i * 157.1) * 0.003
      colors[i * 3] = THREE.MathUtils.clamp(finalColor.r + jitter, 0, 1)
      colors[i * 3 + 1] = THREE.MathUtils.clamp(finalColor.g + jitter, 0, 1)
      colors[i * 3 + 2] = THREE.MathUtils.clamp(finalColor.b + jitter, 0, 1)
    }

    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3))
    return geo
  }, [isFieldBurnt, qualityConfig.groundSegments])

  const plainsGeometry = useMemo(() => createHills(qualityConfig.hillSegments), [qualityConfig.hillSegments])
  useEffect(() => () => groundGeometry.dispose(), [groundGeometry])
  useEffect(() => () => plainsGeometry.dispose(), [plainsGeometry])
  useEffect(() => () => { road.dispose(); path.dispose() }, [road, path])

  return (
    <group name="FarmFieldWorld">
      {/* 1. Main Harvested Ground Plane with Vertex Colors & Contact AO */}
      <mesh
        name="FarmGround"
        geometry={groundGeometry}
        rotation={[-Math.PI / 2, 0, 0]}
        position={[0, -0.01, 0]}
        receiveShadow={isShadows}
      >
        <meshStandardMaterial
          vertexColors
          map={soil}
          bumpMap={isShadows ? soil : null}
          bumpScale={0.045}
          roughness={0.96}
          metalness={0.02}
        />
      </mesh>

      {/* 2. Far Surrounding Green Plains */}
      <mesh
        name="DistantHills" geometry={plainsGeometry}
        rotation={[-Math.PI / 2, 0, 0]}
        position={[0, -0.05, 0]}
        receiveShadow={false}
      >
        <meshStandardMaterial
          vertexColors
          roughness={1.0}
        />
      </mesh>

      {/* 3. Winding Dirt Road with Realistic Tire Wheel Tracks */}
      <mesh
        rotation={[-Math.PI / 2, 0, 0]}
        position={[6, 0.012, 15]} geometry={road}
        receiveShadow={isShadows}
      >
        <meshStandardMaterial
          vertexColors map={treadTexture}
          bumpMap={isShadows ? treadTexture : null}
          bumpScale={0.06}
          roughness={0.92}
        />
      </mesh>

      {/* Cross Path to River with compacted soil */}
      <mesh
        rotation={[-Math.PI / 2, 0, Math.PI / 2]}
        geometry={path}
        position={[-18, 0.014, 2.5]}
        receiveShadow={isShadows}
      >
        <meshStandardMaterial
          map={soil}
          vertexColors color="#BC9365"
          roughness={0.9}
        />
      </mesh>

      {/* 4. Irrigation Canal with Custom Animated Shader Water */}
      <group position={[-44, 0, 0]}>
        {/* Riverbed Trench */}
        <mesh name="CanalBed" position={[0, -0.395, 0]}>
          <boxGeometry args={[12, 0.8, 140]} />
          <meshStandardMaterial color="#4E3629" roughness={1.0} />
        </mesh>

        {/* Animated Shader Water with Ripples, Foam & Fresnel */}
        <CanalWater reducedMotion={reducedMotion} windState={windState} qualityConfig={qualityConfig} />
      </group>
    </group>
  )
}
