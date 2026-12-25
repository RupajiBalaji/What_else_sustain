import React, { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { useFrame } from '@react-three/fiber'
import { useGame3D } from '../context/Game3DContext'

const _skyNormalTop = new THREE.Color('#3572A5')
const _skyNormalBottom = new THREE.Color('#FFE8C5')
const _skySmogTop = new THREE.Color('#4E342E')
const _skySmogBottom = new THREE.Color('#796D61')
const _sunNormalColor = new THREE.Color('#FFF4CC')
const _sunSmogColor = new THREE.Color('#FFAB91')
const _fogNormalColor = new THREE.Color('#FCE5B5')
const _fogSmogColor = new THREE.Color('#D7CCC8')
const _fogCurrentColor = new THREE.Color()

/**
 * Procedural Gradient Sky Dome with Sun Disc & Atmospheric Halo
 */
const skies = {
  rain: [new THREE.Color('#435e76'), new THREE.Color('#a0b7c3'), .55],
  heat: [new THREE.Color('#6c93ae'), new THREE.Color('#ffc076'), 1.14],
  gale: [new THREE.Color('#536582'), new THREE.Color('#d8d1af'), .79],
  haze: [new THREE.Color('#8c7769'), new THREE.Color('#c9a882'), .68],
  clear: [_skyNormalTop, _skyNormalBottom, 1]
}

// A single line buffer for all drops. The camera can still move through the shower.
function Shower({ count, wind }) {
  const lines = useRef(null)
  const vertices = useMemo(() => {
    const data = new Float32Array(count * 6)
    for (let i = 0; i < count; i++) {
      const x = (i * 17.17) % 60 - 30
      const y = (i * 7.317) % 23
      const z = (i * 13.73) % 72 - 20
      data.set([x, y, z, x + .025, y + .52, z - wind * .03], i * 6)
    }
    return data
  }, [count, wind])
  useFrame((_, delta) => {
    const attr = lines.current?.geometry.attributes.position
    if (!attr) return
    const dt = Math.min(delta, .08)
    for (let i = 0; i < vertices.length; i += 6) {
      const y = (vertices[i+1] + 23 - dt * 14) % 23
      const z = (vertices[i+2] + 20 + wind * dt) % 72 - 20
      vertices[i+1] = y
      vertices[i+4] = y + .52
      vertices[i+2] = z
      vertices[i+5] = z - wind * .03
    }
    attr.needsUpdate = true
  })
  return <lineSegments name="SeasonShower" ref={lines} frustumCulled={false}>
    <bufferGeometry><bufferAttribute attach="attributes-position" args={[vertices, 3]} /></bufferGeometry>
    <lineBasicMaterial color="#deefff" transparent opacity={.54} depthWrite={false}/>
  </lineSegments>
}

function GoldenHourSkyDome({ burnProgress = 0, sunPosition, sky }) {
  const meshRef = useRef(null)

  const skyShader = useMemo(() => {
    return {
      uniforms: {
        topColor: { value: new THREE.Color('#3572A5') }, // Crisp azure-blue evening sky (reduces yellow wash)
        bottomColor: { value: new THREE.Color('#FFE8C5') }, // Soft warm golden horizon haze
        sunColor: { value: new THREE.Color('#FFF8E1') }, // Radiant sun disc
        sunHaloColor: { value: new THREE.Color('#FFB300') }, // Golden atmospheric halo
        sunDirection: { value: new THREE.Vector3(0.5, 0.4, 0.5).normalize() },
        exponent: { value: 0.65 }
      },
      vertexShader: `
        varying vec3 vWorldPosition;
        void main() {
          vec4 worldPosition = modelMatrix * vec4(position, 1.0);
          vWorldPosition = worldPosition.xyz;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform vec3 topColor;
        uniform vec3 bottomColor;
        uniform vec3 sunColor;
        uniform vec3 sunHaloColor;
        uniform vec3 sunDirection;
        uniform float exponent;
        varying vec3 vWorldPosition;

        void main() {
          vec3 dir = normalize(vWorldPosition - cameraPosition);
          float h = dir.y;
          vec3 sky = mix(bottomColor, topColor, max(pow(max(h, 0.0), exponent), 0.0));

          // Tightly clamped sun disc and subtle halo (removes white-yellow glare over buildings)
          float sunDot = max(0.0, dot(dir, normalize(sunDirection)));
          float sunDisc = smoothstep(0.9992, 0.9998, sunDot);
          float sunHalo = pow(sunDot, 48.0) * 0.15;

          vec3 finalColor = sky + (sunHaloColor * sunHalo) + (sunColor * sunDisc * 1.2);
          gl_FragColor = vec4(finalColor, 1.0);
          #include <colorspace_fragment>
        }
      `
    }
  }, [])

  useFrame(() => {
    if (!skyShader.uniforms) return
    skyShader.uniforms.topColor.value.lerpColors(sky[0], _skySmogTop, burnProgress)
    skyShader.uniforms.bottomColor.value.lerpColors(sky[1], _skySmogBottom, burnProgress)

    if (sunPosition) {
      skyShader.uniforms.sunDirection.value.copy(sunPosition).normalize()
    }
  })

  return (
    <mesh ref={meshRef} position={[0, 0, 0]}>
      <sphereGeometry args={[170, 32, 20]} />
      <shaderMaterial
        args={[skyShader]}
        side={THREE.BackSide}
        depthWrite={false}
      />
    </mesh>
  )
}

/**
 * Layered Soft Clouds billboard plane drifting with wind
 */
function SoftCloudLayer({ windState, reducedMotion }) {


  // Generate procedural soft cloud texture on canvas
  const cloudTexture = useMemo(() => {
    const canvas = document.createElement('canvas')
    canvas.width = 512
    canvas.height = 512
    const ctx = canvas.getContext('2d')

    ctx.clearRect(0, 0, 512, 512)
    // Draw 14 overlapping soft puff circles
    for (let i = 0; i < 14; i++) {
      const cx = 120 + Math.sin(i * 1.7) * 160 + (i % 3) * 60
      const cy = 180 + Math.cos(i * 2.3) * 110 + (i % 2) * 50
      const r = 55 + (i % 4) * 25
      const grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, r)
      grad.addColorStop(0, 'rgba(255, 248, 235, 0.45)')
      grad.addColorStop(0.5, 'rgba(255, 243, 224, 0.22)')
      grad.addColorStop(1, 'rgba(255, 243, 224, 0)')
      ctx.fillStyle = grad
      ctx.beginPath()
      ctx.arc(cx, cy, r, 0, Math.PI * 2)
      ctx.fill()
    }

    const tex = new THREE.CanvasTexture(canvas)
    tex.wrapS = THREE.RepeatWrapping
    tex.wrapT = THREE.RepeatWrapping
    tex.repeat.set(3, 3)
    return tex
  }, [])

  useEffect(() => () => cloudTexture.dispose(), [cloudTexture])

  useFrame((_, delta) => {
    if (reducedMotion) return
    const speed = (windState?.speedMs ?? 3.8) * Math.min(delta, .1) / 300
    const angle = THREE.MathUtils.degToRad(windState?.directionDeg ?? 75)
    cloudTexture.offset.x -= Math.sin(angle) * speed
    cloudTexture.offset.y += Math.cos(angle) * speed
  })

  return (
    <mesh position={[0, 48, 0]} rotation={[-Math.PI / 2, 0, 0]}>
      <planeGeometry args={[260, 260]} />
      <meshBasicMaterial
        side={THREE.BackSide}
        map={cloudTexture}
        transparent
        opacity={0.65}
        depthWrite={false}
      />
    </mesh>
  )
}

/**
 * Volumetric Light Shafts (God Rays)
 * Cheap additive cones/planes oriented from sun direction, visible through golden haze (High tier only).
 */
function LightShafts({ sunPosition, visible = true }) {
  const shaftsRef = useRef(null)

  useFrame(() => {
    if (!shaftsRef.current || !sunPosition) return
    shaftsRef.current.position.set(0, 0, 0)
    shaftsRef.current.lookAt(sunPosition.x, sunPosition.y, sunPosition.z)
  })

  if (!visible) return null

  return (
    <group ref={shaftsRef} name="LightShaftsGroup">
      {/* 3 Additive Light Beams */}
      <mesh position={[0, 25, 40]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[4, 18, 70, 12, 1, true]} />
        <meshBasicMaterial
          color="#FFE082"
          transparent
          opacity={0.12}
          blending={THREE.AdditiveBlending}
          side={THREE.DoubleSide}
          depthWrite={false}
        />
      </mesh>
      <mesh position={[12, 28, 35]} rotation={[Math.PI / 2, 0.2, 0]}>
        <cylinderGeometry args={[2, 12, 65, 8, 1, true]} />
        <meshBasicMaterial
          color="#FFD54F"
          transparent
          opacity={0.08}
          blending={THREE.AdditiveBlending}
          side={THREE.DoubleSide}
          depthWrite={false}
        />
      </mesh>
    </group>
  )
}

export default function WorldEnvironment() {
  const { qualityConfig, burnProgress, burnState, windState, reducedMotion, isDayCyclePaused, persistentState, seasonPhase, conditions } = useGame3D()
  const weather = seasonPhase === 'growing' ? conditions.sky : 'clear'
  const sky = skies[weather]
  const sunLightRef = useRef(null)
  const sunPosRef = useRef(new THREE.Vector3(42, 38, 28))

  const elapsed = useRef(0)
  const target = useMemo(() => {
    const center = new THREE.Object3D()
    center.position.set(-4, 0, 16)
    return center
  }, [])

  const villageHealth = persistentState?.villageHealth ?? 75
  const villageSmogHaze = villageHealth < 65 ? ((65 - villageHealth) / 65) * 0.35 : 0
  const effectiveProgress = Math.min(
    1.0,
    (burnState === 'consequence' ? 1.0 : burnProgress || 0) + villageSmogHaze
  )

  // Day/night cycle: slow orbit around field (pausable via isDayCyclePaused)
  useFrame((_, delta) => {
    if (!sunLightRef.current) return
    if (!isDayCyclePaused && !reducedMotion) elapsed.current += Math.min(delta, .1)
    const angle = .52 + elapsed.current * .012
    sunPosRef.current.set(62 * Math.cos(angle), 35 + 12 * Math.sin(angle), 62 * Math.sin(angle))
    sunLightRef.current.position.copy(target.position).add(sunPosRef.current)

    // Dim sun intensity and shift to smoky warm tone as fire spreads (crisp contrast)
    const baseIntensity = 2.15 * sky[2] * (1.0 - effectiveProgress * 0.32)
    sunLightRef.current.intensity = Math.max(0.85, baseIntensity)
    sunLightRef.current.color.lerpColors(_sunNormalColor, _sunSmogColor, effectiveProgress)
  }, -1)

  // Distance fog: tinted to warm atmospheric haze, maintaining visibility for village houses & plume
  const currentFogColor = _fogCurrentColor.lerpColors(_fogNormalColor, _fogSmogColor, effectiveProgress)

  const fogNear = THREE.MathUtils.lerp(
    qualityConfig.shadows ? 40 : 32,
    qualityConfig.shadows ? 28 : 24,
    effectiveProgress
  )
  const fogFar = THREE.MathUtils.lerp(
    qualityConfig.shadows ? 160 : 125,
    qualityConfig.shadows ? 110 : 90,
    effectiveProgress
  )

  const shadowMapSize = qualityConfig.shadowMapSize || 512

  return (
    <>
      {/* 1. Procedural Gradient Sky Dome with Sun Disc */}
      {weather === 'rain' && !reducedMotion && (
        <Shower count={qualityConfig.tier === 'low' ? 520 : 1300} wind={windState.speedMs} />
      )}
      <GoldenHourSkyDome sky={sky}
        burnProgress={effectiveProgress}
        sunPosition={sunPosRef.current}
      />

      {/* 2. Soft Cloud Layer Moving with Wind */}
      <SoftCloudLayer reducedMotion={reducedMotion} windState={windState} />

      {/* 3. Volumetric God Ray Light Shafts (High Tier Only) */}
      <LightShafts
        sunPosition={sunPosRef.current}
        visible={Boolean(qualityConfig.lightShafts)}
      />

      {/* 4. Atmospheric Fog (dynamically colored & tuned) */}
      <fog attach="fog" args={[currentFogColor, fogNear, fogFar]} />

      {/* 5. Hemisphere Fill Light (Cool blue sky fill for blue-ish shadows vs warm earth ground bounce) */}
      <hemisphereLight
        color={effectiveProgress > 0.4 ? '#BCAAA4' : '#7CB9E8'}
        groundColor={effectiveProgress > 0.4 ? '#6D4C41' : '#4E342E'}
        intensity={THREE.MathUtils.lerp(1.08, 0.7, effectiveProgress)}
      />

      {/* 6. Subtle Ambient Fill Light (Soft cool fill, eliminating muddy wash) */}
      <ambientLight
        intensity={THREE.MathUtils.lerp(0.52, 0.42, effectiveProgress)}
        color={effectiveProgress > 0.4 ? '#FFF8E1' : '#E3F2FD'}
      />

      {/* 7. Golden-Hour Directional Sun with Soft PCF Shadows */}
      <primitive object={target} />
      <directionalLight
        name="FarmSun"
        target={target}
        ref={sunLightRef}
        position={[42, 38, 28]}
        intensity={1.25}
        color="#FFF1D0"
        castShadow={qualityConfig.shadows}
        shadow-mapSize-width={shadowMapSize}
        shadow-mapSize-height={shadowMapSize}
        shadow-camera-near={0.5}
        shadow-camera-far={150}
        shadow-camera-left={-48}
        shadow-camera-right={48}
        shadow-camera-top={48}
        shadow-camera-bottom={-48}
        shadow-normalBias={0.035}
        shadow-bias={-0.00018}
      />
    </>
  )
}
