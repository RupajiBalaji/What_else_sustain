import { mulchSpread } from '../world/residue'
import React, { useMemo, useRef, useEffect } from 'react'
import * as THREE from 'three'
import { useFrame, useThree } from '@react-three/fiber'
import { useGame3D } from '../context/Game3DContext'
import { STRAW_PILES_DATA } from '../config/strawData'
import { burnFraction, windVector, flameHeat, BURN_SECONDS } from '../world/burnEffects'
import { baleSpawn, BALE_COUNT, pileVisible, fieldAvailable } from '../world/farmObstacles'
export { STRAW_PILES_DATA }

// Reusable singletons to prevent allocation churn across season cycles
const STRAW_CONE_GEO = new THREE.ConeGeometry(1.25, 1.9, 10)
const STRAW_CYLINDER_GEO = new THREE.CylinderGeometry(1.25, 1.35, 0.26, 10)
const CHARRING_CONE_GEO = new THREE.ConeGeometry(1.25, 1.9, 14)
const FLAME_PLANE_GEO_1 = new THREE.PlaneGeometry(1.05, 2.75, 6, 8)
const FLAME_PLANE_GEO_2 = new THREE.PlaneGeometry(0.95, 2.60, 6, 8)
const TARGET_RING_OUTER = new THREE.RingGeometry(2.5, 3.2, 32)
const TARGET_RING_INNER = new THREE.RingGeometry(2.2, 2.5, 32)
const EMBER_RING_GEO = new THREE.RingGeometry(1.2, 1.6, 16)
;[
  STRAW_CONE_GEO,
  STRAW_CYLINDER_GEO,
  CHARRING_CONE_GEO,
  FLAME_PLANE_GEO_1,
  FLAME_PLANE_GEO_2,
  TARGET_RING_OUTER,
  TARGET_RING_INNER,
  EMBER_RING_GEO
].forEach((g) => {
  g.dispose = () => {}
})

export const SHARED_FLAME_MATERIAL = new THREE.ShaderMaterial({
  uniforms: {
    uTime: { value: 0 },
    uWind: { value: new THREE.Vector2() },
    uCoreColor: { value: new THREE.Color('#FF6D00') },
    uFlameColor: { value: new THREE.Color('#FF9800') },
    uTipColor: { value: new THREE.Color('#FFC107') },
    uEdgeColor: { value: new THREE.Color('#D84315') }
  },
  vertexShader: `
    uniform float uTime;
    uniform vec2 uWind;
    varying vec2 vUv;
    void main() {
      vUv = uv;
      vec3 pos = position;
      vec4 world = modelMatrix * vec4(pos, 1.0);
      float phase = world.x * 1.6 + world.z * 2.3;
      float wave = sin(pos.y * 7.0 - uTime * 9.0 + phase) * 0.12 * vUv.y;
      float sway = cos(pos.y * 5.0 - uTime * 7.0 + phase) * 0.09 * vUv.y;
      pos.x += wave;
      pos.z += sway;
      world = modelMatrix * vec4(pos, 1.0);
      world.xz += uWind * .18 * vUv.y * vUv.y * max(0.0, world.y / 3.0);
      gl_Position = projectionMatrix * viewMatrix * world;
    }
  `,
  fragmentShader: `
    uniform float uTime;

    uniform vec3 uCoreColor;
    uniform vec3 uFlameColor;
    uniform vec3 uTipColor;
    uniform vec3 uEdgeColor;
    varying vec2 vUv;

    void main() {
      float widthAtY = (1.0 - pow(vUv.y, 1.25)) * pow(max(0.01, vUv.y), 0.32) * 1.9;
      float distFromCenter = abs(vUv.x - 0.5) * 2.0;
      float flicker = sin(uTime * 19.0 + vUv.y * 15.0) * 0.08 * vUv.y;
      float flameShape = widthAtY + flicker - distFromCenter;
      float alpha = smoothstep(-0.02, 0.20, flameShape);

      if (alpha <= 0.01) discard;

      vec3 col = mix(uCoreColor, uFlameColor, smoothstep(0.05, 0.40, vUv.y));
      col = mix(col, uTipColor, smoothstep(0.40, 0.88, vUv.y));

      float edgeFactor = 1.0 - smoothstep(0.0, 0.12, flameShape);
      col = mix(col, uEdgeColor, edgeFactor * 0.65);

      col = clamp(col, vec3(0.0), vec3(0.92, 0.72, 0.04));

      gl_FragColor = vec4(col, alpha * .9 * (1. - smoothstep(.8, 1., vUv.y)));
    }
  `,
  transparent: true,
  depthWrite: false,
  blending: THREE.NormalBlending,
  side: THREE.DoubleSide
})

/**
 * Animated Layered Flames directly attached to burning piles.
 * Guarantees dynamic leaping tongues of fire on every quality tier,
 * strictly capped to orange core, yellow tips, and red-orange edges (zero pure white).
 * Tongues are distinct, tall, flickering, and narrower than the pile's width + 40%.
 */
function BurningPileFlames({ demoTime, ignitedAt, reducedMotion }) {
  const groupRef = useRef(null)
  const flameMaterial = SHARED_FLAME_MATERIAL
  useFrame(({ clock }) => {
    const progress = burnFraction(ignitedAt, (demoTime ?? Date.now()))
    const group = groupRef.current
    group.visible = progress < 1 && !window.__wes_debug?.disableTourEffects
    const pulse = reducedMotion ? 1 : 1 + Math.sin(clock.elapsedTime * 9 + ignitedAt % 31) * .07
    const scale = pulse * flameHeat(progress * BURN_SECONDS)
    group.scale.set(scale, scale * 1.1, scale)
  })

  // 5 distinct, tall, wider flame tongues positioned around the pile perimeter
  const TONGUE_POSITIONS = [
    { pos: [0.42, 0.52, 0.35], rotY: 0.35, scale: [0.95, 1.35, 0.95] },
    { pos: [-0.46, 0.48, 0.24], rotY: -0.65, scale: [0.90, 1.30, 0.90] },
    { pos: [0.15, 0.60, -0.45], rotY: 1.25, scale: [1.00, 1.45, 1.00] },
    { pos: [-0.35, 0.54, -0.34], rotY: 2.15, scale: [0.85, 1.25, 0.85] },
    { pos: [0.0, 0.65, 0.0], rotY: -1.45, scale: [1.10, 1.55, 1.10] }
  ]

  return (
    <group name="PileFlames" ref={groupRef} position={[0, 0.45, 0]}>
      {TONGUE_POSITIONS.map((tongue, idx) => (
        <group key={idx} position={tongue.pos} scale={tongue.scale} rotation={[0, tongue.rotY, 0]}>
          <mesh dispose={null} material={flameMaterial} geometry={FLAME_PLANE_GEO_1} />
          <mesh dispose={null} material={flameMaterial} geometry={FLAME_PLANE_GEO_2} rotation={[0, Math.PI / 2, 0]} />
        </group>
      ))}

      {/* Warm ground glow handled by FireSmokeSystem on High tier; avoid dynamic pointLight shader recompile on burn */}
    </group>
  )
}

/**
 * Charring Burning Pile Cone with animated incandescent glowing cracks and ash progression
 * Driven directly by burnProgress per pile (straw -> black char -> glowing cracks -> powdery grey ash)
 */
function CharringPileCone({ demoTime, isBurning, burnProgress = 0, ignitedAt, reducedMotion }) {
  const materialRef = useRef(null)
  const cone = useRef(null)
  const scorch = useRef(null)

  const charShader = useMemo(() => {
    return new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uIsBurning: { value: isBurning ? 1.0 : 0.0 },
        uBurnProgress: { value: burnProgress }
      },
      vertexShader: `
        varying vec2 vUv;
        varying vec3 vPos;
        void main() {
          vUv = uv;
          vPos = position;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform float uIsBurning;
        uniform float uBurnProgress;
        varying vec2 vUv;
        varying vec3 vPos;

        void main() {
          vec3 strawStart = vec3(0.55, 0.38, 0.16);
          vec3 deepChar = vec3(0.08, 0.07, 0.06);
          vec3 greyAsh = vec3(0.38, 0.36, 0.35);

          // Char transition early, then ash transition late
          vec3 baseCol = mix(strawStart, deepChar, clamp(uBurnProgress * 3.5, 0.0, 1.0));
          baseCol = mix(baseCol, greyAsh, smoothstep(0.55, 0.95, uBurnProgress));

          if (uIsBurning > 0.5) {
            float noise1 = sin(vPos.x * 14.0 + sin(vPos.y * 18.0));
            float noise2 = cos(vPos.z * 14.0 + cos(vPos.y * 10.0));
            float crack = smoothstep(0.60, 0.88, abs(noise1 * noise2));
            float pulse = sin(uTime * 11.0 + vPos.y * 9.0) * 0.25 + 0.75;

            // Glowing cracks early and mid-burn, fading as pile cools to ash (clamped to prevent white blowout)
            float crackVisibility = smoothstep(0.0, 0.2, uBurnProgress) * (1.0 - smoothstep(0.65, 0.95, uBurnProgress));
            vec3 crackColor = mix(vec3(0.95, 0.22, 0.0), vec3(1.0, 0.65, 0.08), crack) * pulse * 1.1;
            baseCol = mix(baseCol, crackColor, crack * crackVisibility);
          }

          // Strict cap: ensure no white pixels
          baseCol = clamp(baseCol, vec3(0.0), vec3(0.90, 0.70, 0.30));
          gl_FragColor = vec4(baseCol, 1.0);
        }
      `
    })
  }, [])

  useEffect(() => () => charShader.dispose(), [charShader])
  useFrame(({ clock }) => {
    const p = isBurning ? burnFraction(ignitedAt, (demoTime ?? Date.now())) : 1
    const uniforms = materialRef.current.uniforms
    uniforms.uTime.value = reducedMotion ? 0 : clock.elapsedTime
    uniforms.uIsBurning.value = isBurning ? 1 : 0
    uniforms.uBurnProgress.value = p
    const height = 1 - p * .68
    cone.current.position.y = 1.05 * height
    cone.current.scale.set(1 + p * .15, height, 1 + p * .15)
    scorch.current.scale.setScalar(1.25 + p * 1.45)
  })

  return (
    <>
      <mesh ref={cone} dispose={null} geometry={CHARRING_CONE_GEO}>
        <primitive object={charShader} ref={materialRef} attach="material" />
      </mesh>
      <mesh name="ScorchedSoil" ref={scorch} position={[0, .028, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[2, 2]} />
        <shaderMaterial transparent depthWrite={false}
          vertexShader={`varying vec2 v;
            void main() {
              v = uv * 2. - 1.;
              gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
            }`}
          fragmentShader={`varying vec2 v;
            void main() {
              float edge = length(v) + sin(v.x * 23.) * cos(v.y * 19.) * .08;
              float ash = .08 + .055 * sin(v.x * 82.) * sin(v.y * 65.);
              gl_FragColor = vec4(ash, ash * .88, ash * .8, .9 * (1. - smoothstep(.55, .96, edge)));
            }`}
        />
      </mesh>
    </>
  )
}

/**
 * Pulsing quest beacon ring rendered on the nearest straw pile
 */
function PulsingTargetRing({ isSelected }) {
  const outerRingRef = useRef(null)

  useFrame(({ clock }) => {
    if (!outerRingRef.current) return
    const t = clock.getElapsedTime()
    const pulse = 1.0 + Math.sin(t * 3.5) * 0.12
    outerRingRef.current.scale.set(pulse, pulse, 1)
  })

  return (
    <group position={[0, 0.05, 0]}>
      {/* Outer pulsating beacon ring */}
      <mesh dispose={null} ref={outerRingRef} rotation={[-Math.PI / 2, 0, 0]} geometry={TARGET_RING_OUTER}>
        <meshBasicMaterial
          color={isSelected ? '#FFB300' : '#FFD54F'}
          transparent
          opacity={isSelected ? 0.85 : 0.6}
        />
      </mesh>
      {/* Inner beacon core ring */}
      <mesh dispose={null} rotation={[-Math.PI / 2, 0, 0]} geometry={TARGET_RING_INNER}>
        <meshBasicMaterial
          color="#FFA000"
          transparent
          opacity={0.75}
        />
      </mesh>
    </group>
  )
}

const _strawTopCol = new THREE.Color('#F5B041')
const _compostTopCol = new THREE.Color('#2E1E11')
const _strawBaseCol = new THREE.Color('#E59866')
const _compostBaseCol = new THREE.Color('#23160D')

export default function StrawPiles() {
  const {
    windState, reducedMotion, quality,
    interactionTarget,
    handleInteract,
    nearestPileInfo,
    isFieldBurnt,
    ignitedPiles,
    burnState,
    burnProgress = 0,
    activeAlternative,
    alternativeProgress,
    harvestState,
    seasonPhase,
    pileTourRef,
    demoTime, ignitedAtMapRef
  } = useGame3D()
  const { camera } = useThree()
  const isHigh = quality === 'high'
  const pileGroupRefs = useRef([])
  const topMatRefs = useRef([])
  const baseMatRefs = useRef([])
  const compostPatchRefs = useRef([])
  const treatedAt = useRef(new Map())

  const wind = useMemo(() => windVector(windState), [windState])
  useFrame(({ clock }) => {
    const uniforms = SHARED_FLAME_MATERIAL.uniforms
    uniforms.uTime.value = reducedMotion ? 0 : clock.elapsedTime
    uniforms.uWind.value.set(wind.x, wind.z)
  })
  useEffect(() => {
    const debug = window.__wes_debug ??= {}
    debug.isFlameMeshMounted = () => burnState === 'burning' && !debug.disableTourEffects &&
      ignitedPiles.some(id => burnFraction(ignitedAtMapRef.current[id], (demoTime ?? Date.now())) < 1)
    return () => { delete debug.isFlameMeshMounted }
  }, [burnState, ignitedPiles, ignitedAtMapRef, demoTime])

  // Expose debug hook and drive per-pile compost darkening/shrinking with zero React re-renders
  useFrame(() => {
    if (activeAlternative === 'compost') {
      const tourPiles = pileTourRef?.current?.piles || []
      for (let i = 0; i < STRAW_PILES_DATA.length; i++) {
        const pile = STRAW_PILES_DATA[i]
        const tourEntry = tourPiles.find((tp) => tp.id === pile.id)
        const wet = tourEntry?.sprayProgress || 0
        const now = performance.now()
        if (wet > 0 && !treatedAt.current.has(pile.id)) treatedAt.current.set(pile.id, now)
        // Illustrative time lapse: dampen first, then settle into dark compost.
        const age = now - (treatedAt.current.get(pile.id) ?? now)
        const sp = wet * (.3 + .7 * THREE.MathUtils.smoothstep(age, 500, 3800))
        const grp = pileGroupRefs.current[i]
        if (grp) {
          grp.scale.set(pile.scale, pile.scale * Math.max(0.32, 1.0 - sp * 0.68), pile.scale)
        }
        const topMat = topMatRefs.current[i]
        if (topMat) {
          topMat.color.copy(_strawTopCol).lerp(_compostTopCol, sp)
        }
        const baseMat = baseMatRefs.current[i]
        if (baseMat) {
          baseMat.color.copy(_strawBaseCol).lerp(_compostBaseCol, sp)
        }
        const patch = compostPatchRefs.current[i]
        if (patch) {
          patch.visible = sp > 0.05
          const ps = 0.35 + sp * 0.65
          patch.scale.set(ps, ps, 1)
        }
      }
    } else {
      treatedAt.current.clear()
      for (let i = 0; i < STRAW_PILES_DATA.length; i++) {
        const patch = compostPatchRefs.current[i]
        if (patch) patch.visible = false
      }
    }
    if (typeof window !== 'undefined') {
      if (!window.__wes_debug) window.__wes_debug = {}
      const tour = pileTourRef?.current
      const tourLead = tour?.piles?.length ? (tour.piles[tour.currentIndex] || tour.piles[tour.piles.length - 1]) : null
      const leadPile = tourLead || STRAW_PILES_DATA.find((p) => ignitedPiles?.includes(p.id)) || STRAW_PILES_DATA[0]
      window.__wes_debug.getIgnitedPileScreenPos = (preferredPileId) => {
        const liveTour = pileTourRef?.current
        const preferredPile = preferredPileId ? STRAW_PILES_DATA.find((p) => p.id === preferredPileId) : null
        const actingPile = liveTour?.piles?.find((p) => p.status === 'acting')
        const lastIgnitedId = ignitedPiles?.length ? ignitedPiles[ignitedPiles.length - 1] : null
        const lastIgnitedPile = lastIgnitedId ? STRAW_PILES_DATA.find((p) => p.id === lastIgnitedId) : null
        const liveTourLead = liveTour?.piles?.length
          ? (liveTour.piles[liveTour.currentIndex] || liveTour.piles[liveTour.piles.length - 1])
          : null
        const targetPile = preferredPile || actingPile || lastIgnitedPile || liveTourLead || leadPile
        camera.updateMatrixWorld()
        camera.matrixWorldInverse.copy(camera.matrixWorld).invert()
        const centerV = new THREE.Vector3(targetPile.x, 1.3, targetPile.z)
        centerV.project(camera)
        const x = Math.round(((centerV.x + 1) * window.innerWidth) / 2)
        const y = Math.round(((-centerV.y + 1) * window.innerHeight) / 2)
        const inFrustum = centerV.z < 1.0 && centerV.x >= -1.05 && centerV.x <= 1.05 && centerV.y >= -1.05 && centerV.y <= 1.05

        // Bounding box enclosing the pile cone and flame tongues (radius ~ 1.35m, height ~ 2.6m)
        const corners = [
          new THREE.Vector3(targetPile.x - 1.3, 0.0, targetPile.z - 1.3),
          new THREE.Vector3(targetPile.x + 1.3, 0.0, targetPile.z - 1.3),
          new THREE.Vector3(targetPile.x - 1.3, 0.0, targetPile.z + 1.3),
          new THREE.Vector3(targetPile.x + 1.3, 0.0, targetPile.z + 1.3),
          new THREE.Vector3(targetPile.x - 1.1, 2.6, targetPile.z - 1.1),
          new THREE.Vector3(targetPile.x + 1.1, 2.6, targetPile.z - 1.1),
          new THREE.Vector3(targetPile.x - 1.1, 2.6, targetPile.z + 1.1),
          new THREE.Vector3(targetPile.x + 1.1, 2.6, targetPile.z + 1.1)
        ]
        let minX = Infinity, maxX = -Infinity
        let minY = Infinity, maxY = -Infinity
        corners.forEach((c) => {
          c.project(camera)
          const sx = ((c.x + 1) * window.innerWidth) / 2
          const sy = ((-c.y + 1) * window.innerHeight) / 2
          if (sx < minX) minX = sx
          if (sx > maxX) maxX = sx
          if (sy < minY) minY = sy
          if (sy > maxY) maxY = sy
        })

        return {
          x,
          y,
          inFrustum,
          pileId: targetPile.id,
          burnState,
          burnProgress,
          worldPos: { x: targetPile.x, y: 1.3, z: targetPile.z },
          boundingBox: {
            minX: Math.max(0, Math.floor(minX)),
            maxX: Math.min(window.innerWidth, Math.ceil(maxX)),
            minY: Math.max(0, Math.floor(minY)),
            maxY: Math.min(window.innerHeight, Math.ceil(maxY)),
            width: Math.max(20, Math.ceil(maxX - minX)),
            height: Math.max(20, Math.ceil(maxY - minY))
          }
        }
      }
      window.__wes_debug.getBurnProgress = () => burnProgress
    }
  })

  useEffect(() => {
    return () => {
      if (typeof window !== 'undefined' && window.__wes_debug) {
        delete window.__wes_debug.getIgnitedPileScreenPos
      }
    }
  }, [])

  // Straw mounds are created only after the harvest sequence completes
  if (!fieldAvailable(harvestState, seasonPhase)) {
    return null
  }

  return (
    <group name="StrawPilesGroup">
      {STRAW_PILES_DATA.map((pile, idx) => {
        if (!pileVisible(idx, activeAlternative, alternativeProgress || 0)) return null
        const isSelected = !activeAlternative && interactionTarget?.id === pile.id
        const isNearest = nearestPileInfo?.id === pile.id
        const isIgnited = ignitedPiles.includes(pile.id)
        const isBurnt = isFieldBurnt || ((burnState === 'burning' || burnState === 'consequence') && isIgnited)

        // Mulching follows the order of the spreading straw; Compost shrinks/darkens per-pile in useFrame above
        const isMulching = activeAlternative === 'mulch'
        // The drill passes over loose residue, not a standing stack.
        const onDrillPath = activeAlternative === 'happy_seeder' && pile.z >= 11 && pile.z <= 19.5 &&
          pile.x >= -9 && pile.x <= 3.5
        let heightScale = onDrillPath ? .045 : 1
        if (isMulching) {
          heightScale = 1 - mulchSpread(alternativeProgress, idx) * .94
        } else if (activeAlternative === 'bale_sell' && idx < BALE_COUNT) {
          const p = alternativeProgress || 0
          const visitP = baleSpawn(idx)
          if (p >= visitP) {
            heightScale = Math.max(0.05, 1.0 - (p - visitP) / 0.025)
          }
        }

        // Per-pile burn progress driven by time since THIS pile ignited
        const ignitedAt = ignitedAtMapRef?.current?.[pile.id]
        const perPileBurnProg = isBurnt
          ? (burnState === 'burning' ? burnFraction(ignitedAt, (demoTime ?? Date.now())) : 1)
          : 0

        // Palette: Rich golden straw normally, charred ash when burnt
        const topColor = isBurnt
          ? (perPileBurnProg > 0.6 ? '#424242' : '#24201E')
          : isSelected
          ? '#FFE082'
          : '#F5B041'

        const baseColor = isBurnt
          ? (perPileBurnProg > 0.6 ? '#303030' : '#181514')
          : isSelected
          ? '#FFB74D'
          : '#E59866'

        return (
          <group
            key={pile.id}
            ref={(el) => {
              pileGroupRefs.current[idx] = el
            }}
            position={[pile.x, 0, pile.z]}
            scale={[pile.scale * (onDrillPath ? 1.5 : 1), pile.scale * heightScale, pile.scale]}
            onClick={(e) => {
              e.stopPropagation()
              if (isSelected && burnState === 'idle') {
                handleInteract()
              }
            }}
            onPointerOver={() => {
              if (isSelected && burnState === 'idle') {
                document.body.style.cursor = 'pointer'
              }
            }}
            onPointerOut={() => {
              document.body.style.cursor = 'default'
            }}
          >
            {/* 1. Main straw mound: Charring with glowing cracks and ash progression during burn */}
            {isBurnt ? (
              <CharringPileCone demoTime={demoTime} ignitedAt={ignitedAt} reducedMotion={reducedMotion}
                isBurning={(burnState === 'burning' || burnState === 'lighting') && isIgnited}
                burnProgress={perPileBurnProg}
              />
            ) : (
              <mesh dispose={null} position={[0, 1.05, 0]} geometry={STRAW_CONE_GEO} castShadow={isHigh} receiveShadow={isHigh}>
                <meshStandardMaterial
                  ref={(el) => {
                    topMatRefs.current[idx] = el
                  }}
                  color={topColor}
                  roughness={0.88}
                  metalness={0.02}
                  emissive={isSelected ? '#FF8F00' : '#000000'}
                  emissiveIntensity={isSelected ? 0.35 : 0}
                />
              </mesh>
            )}

            {/* 2. Base straw skirt ring: shrinks with ash */}
            <mesh
              dispose={null}
              position={[0, 0.13 * (isBurnt ? Math.max(0.35, 1.0 - perPileBurnProg * 0.65) : 1.0), 0]}
              scale={[
                isBurnt ? 1.0 + perPileBurnProg * 0.1 : 1.0,
                isBurnt ? Math.max(0.35, 1.0 - perPileBurnProg * 0.65) : 1.0,
                isBurnt ? 1.0 + perPileBurnProg * 0.1 : 1.0
              ]}
              geometry={STRAW_CYLINDER_GEO}
              castShadow={isHigh}
              receiveShadow={isHigh}
            >
              <meshStandardMaterial
                ref={(el) => {
                  baseMatRefs.current[idx] = el
                }}
                color={baseColor}
                roughness={0.96}
              />
            </mesh>

            {/* Per-pile dark organic compost patch (visible only once sprayed) */}
            <mesh
              ref={(el) => {
                compostPatchRefs.current[idx] = el
              }}
              rotation={[-Math.PI / 2, 0, 0]}
              position={[0, 0.03, 0]}
              visible={false}
              receiveShadow={isHigh}
            >
              <circleGeometry args={[1.65, 14]} />
              <meshStandardMaterial color="#2E1E11" roughness={0.98} />
            </mesh>

            {/* 3. Layered Leaping Flames on Ignited Pile (On Every Tier) */}
            {isIgnited && burnState === 'burning' && (
              <BurningPileFlames demoTime={demoTime} ignitedAt={ignitedAt} reducedMotion={reducedMotion} />
            )}

            {/* 4. Pulsing Target Beacon on Nearest Straw Pile */}
            {isNearest && !activeAlternative && burnState === 'idle' && !isBurnt && (
              <PulsingTargetRing isSelected={isSelected} />
            )}

            {/* 5. Smoldering ember ring when burnt */}
            {isBurnt && (
              <mesh dispose={null} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.05, 0]} geometry={EMBER_RING_GEO}>
                <meshBasicMaterial color={burnProgress > 0.6 ? '#424242' : '#3E2723'} transparent opacity={0.8} />
              </mesh>
            )}
          </group>
        )
      })}
    </group>
  )
}
