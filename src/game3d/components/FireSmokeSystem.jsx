import React, { useMemo, useRef, useEffect } from 'react'
import * as THREE from 'three'
import { useFrame, useThree } from '@react-three/fiber'
import { useGame3D } from '../context/Game3DContext'
import { STRAW_PILES_DATA } from '../config/strawData'
import { BURN_SECONDS, plume, windVector, flameHeat } from '../world/burnEffects'

const _particleDummy = new THREE.Object3D()

/**
 * Procedural Sprite Generators (Generated once on HTML5 canvas as CanvasTexture)
 */
function createParticleTexture(type) {
  const canvas = document.createElement('canvas')
  canvas.width = 128
  canvas.height = type === 'fire' ? 256 : 128
  const ctx = canvas.getContext('2d')
  ctx.clearRect(0, 0, canvas.width, canvas.height)

  if (type === 'fire') {
    // Slender flame tongue with vivid orange core, amber body, golden-yellow tips, crimson edges (ZERO pure white)
    const grad = ctx.createLinearGradient(64, 250, 64, 10)
    grad.addColorStop(0, 'rgba(255, 109, 0, 0.95)') // Deep fiery orange core
    grad.addColorStop(0.25, 'rgba(255, 152, 0, 0.90)') // Amber fiery orange
    grad.addColorStop(0.65, 'rgba(255, 193, 7, 0.85)') // Pure golden yellow tips
    grad.addColorStop(0.90, 'rgba(216, 67, 21, 0.50)') // Crimson red-orange edges
    grad.addColorStop(1.0, 'rgba(191, 54, 12, 0.0)') // Tapered flickering tip

    ctx.fillStyle = grad
    ctx.beginPath()
    ctx.moveTo(64, 10)
    ctx.bezierCurveTo(88, 75, 102, 160, 95, 245)
    ctx.quadraticCurveTo(64, 255, 33, 245)
    ctx.bezierCurveTo(26, 160, 40, 75, 64, 10)
    ctx.closePath()
    ctx.fill()

    // Inner warm amber flame core (strictly capped, no white stops)
    const coreGrad = ctx.createLinearGradient(64, 250, 64, 70)
    coreGrad.addColorStop(0, 'rgba(255, 140, 0, 0.92)')
    coreGrad.addColorStop(0.5, 'rgba(255, 179, 0, 0.80)')
    coreGrad.addColorStop(1.0, 'rgba(255, 193, 7, 0.0)')
    ctx.fillStyle = coreGrad
    ctx.beginPath()
    ctx.moveTo(64, 70)
    ctx.bezierCurveTo(76, 125, 84, 185, 80, 245)
    ctx.quadraticCurveTo(64, 252, 48, 245)
    ctx.bezierCurveTo(44, 185, 52, 125, 64, 70)
    ctx.closePath()
    ctx.fill()
  } else if (type === 'ember') {
    // Sharp glowing spark (orange-gold)
    const grad = ctx.createRadialGradient(64, 64, 0, 64, 64, 48)
    grad.addColorStop(0, 'rgba(255, 193, 7, 1.0)')
    grad.addColorStop(0.35, 'rgba(255, 140, 0, 0.85)')
    grad.addColorStop(0.7, 'rgba(230, 81, 0, 0.4)')
    grad.addColorStop(1.0, 'rgba(191, 54, 12, 0.0)')
    ctx.fillStyle = grad
    ctx.beginPath()
    ctx.arc(64, 64, 48, 0, Math.PI * 2)
    ctx.fill()
  } else {
    // Soft turbulent smoke puff (dense dark charcoal core fading to dark umber)
    const grad = ctx.createRadialGradient(64, 64, 4, 64, 64, 60)
    grad.addColorStop(0, 'rgba(20, 18, 17, 0.96)') // Dense dark charcoal
    grad.addColorStop(0.35, 'rgba(34, 30, 28, 0.88)') // Dark soot
    grad.addColorStop(0.7, 'rgba(52, 46, 42, 0.58)') // Smoky umber
    grad.addColorStop(1.0, 'rgba(52, 46, 42, 0.0)')
    ctx.fillStyle = grad
    ctx.beginPath()
    ctx.arc(64, 64, 60, 0, Math.PI * 2)
    ctx.fill()
    // Soft overlapping lobes break up the circular outline without extra draws.
    for (let n = 0; n < 12; n++) {
      const a = n * 2.4
      const x = 64 + Math.cos(a) * 34
      const y = 64 + Math.sin(a) * 34
      const lobe = ctx.createRadialGradient(x, y, 0, x, y, 22 + 7 * Math.sin(3 * a))
      lobe.addColorStop(0, 'rgba(64,58,51,.48)')
      lobe.addColorStop(1, 'rgba(64,58,51,0)')
      ctx.fillStyle = lobe
      ctx.fillRect(0, 0, 128, 128)
    }
  }

  const tex = new THREE.CanvasTexture(canvas)
  tex.generateMipmaps = true
  tex.needsUpdate = true
  return tex
}



export default function FireSmokeSystem() {
  const {
    burnState,
    windState,
    ignitedPiles,
    demoTime, ignitedAtMapRef,
    reducedMotion,
    qualityConfig
  } = useGame3D()

  const fireMeshRef = useRef(null)
  const emberMeshRef = useRef(null)
  const smokeMeshRef = useRef(null)
  const lightRef = useRef(null)

  const isBurning = burnState === 'burning'
  const isConsequence = burnState === 'consequence'
  const isSmokeActive = isBurning || isConsequence

  // Particle caps from qualityConfig
  const maxFire = qualityConfig.fireParticles || 180
  const maxSmoke = qualityConfig.smokeParticles || 140
  const maxEmbers = qualityConfig.emberParticles || 50

  const fireTexture = useMemo(() => createParticleTexture('fire'), [])
  const smokeTexture = useMemo(() => createParticleTexture('smoke'), [])
  const emberTexture = useMemo(() => createParticleTexture('ember'), [])

  const wind = useMemo(() => windVector(windState), [windState])
  const sources = useMemo(() => ignitedPiles.map(id => STRAW_PILES_DATA.find(p => p.id === id)), [ignitedPiles])
  const smokeTint = useMemo(() => new THREE.Color(), [])

  useFrame(({ camera }) => {
    const disabled = Boolean(window.__wes_debug?.disableTourEffects)
    const now = demoTime ?? Date.now()
    const starts = ignitedAtMapRef.current
    const motion = reducedMotion ? 0 : 1
    const fire = fireMeshRef.current
    const sparks = emberMeshRef.current
    const smoke = smokeMeshRef.current
    fire.count = sparks.count = smoke.count = 0
    fire.visible = sparks.visible = smoke.visible = false
    const light = lightRef.current
    if (light) light.intensity = 0
    if (!isSmokeActive || !sources.length) return

    // Keep existing puffs on their source as the next pile lights. New slots
    // start at the base instead of inheriting a previous tour's coordinates.
    const slots = sources.length
    for (let j = 0; j < slots; j++) {
      const pile = sources[j]
      const age = Math.max(0, (now - starts[pile.id]) / 1000)
      if (!Number.isFinite(age)) continue
      const heat = isBurning && !disabled ? flameHeat(age) : 0
      if (heat > 0) {
        if (light) {
          light.position.set(pile.x, 1.5, pile.z)
          light.intensity = heat * (4 + motion * Math.sin(age * 13) * .55)
        }
        for (let k = 0; k < 2; k++) {
          const ember = k === 1
          if (ember && reducedMotion) continue
          const mesh = ember ? sparks : fire
          const limit = ember ? maxEmbers : maxFire
          for (let i = j; i < limit; i += slots) {
            const seed = (i - j) / slots * 2.4 + j
            const period = ember ? 1.8 : .88
            const t = ((age * (reducedMotion ? .25 : 1) + seed * .63) % period) / period
            const drift = t * t * (ember ? .76 : .17)
            const radius = .58 + .25 * Math.sin(seed * 5)
            _particleDummy.position.set(
              pile.x + Math.cos(seed) * radius + wind.x * drift,
              .42 + heat * (t * (ember ? 4.1 : 2.55) + .18 * Math.sin(seed)) - (ember ? t ** 3 * 1.3 : 0),
              pile.z + Math.sin(seed) * radius + wind.z * drift
            )
            _particleDummy.quaternion.copy(camera.quaternion)
            const size = heat * Math.sin(t * Math.PI) * (ember ? .36 : 1.1)
            _particleDummy.scale.set(size, size * (ember ? 1.8 : 1.15), size)
            _particleDummy.updateMatrix()
            mesh.setMatrixAt(mesh.count++, _particleDummy.matrix)
          }
        }
      }

      // A finite tail of smoke continues past the flame and thins over the houses.
      const life = 13
      const samples = Math.min(32, Math.ceil((maxSmoke - j) / slots))
      for (let index = 0; index < samples; index++) {
        const seed = index * 2.4 + j
        const delay = index * life / samples
        if (age < delay) continue
        const t = (age - delay) % life
        if (age - t > BURN_SECONDS + 3) continue
        plume(_particleDummy.position, pile, wind, t, seed, motion)
        _particleDummy.quaternion.copy(camera.quaternion)
        const cooling = THREE.MathUtils.smoothstep(age - t, 5, BURN_SECONDS + 3)
        const fade = (1 - THREE.MathUtils.smoothstep(t, 10, life)) * (1 - cooling * .65)
        const size = (.7 + Math.sqrt(t) * 1.05) * fade * (qualityConfig.tier === 'low' ? .82 : 1)
        _particleDummy.rotateZ(seed + motion * t * .22)
        _particleDummy.scale.set(size, size * .84, size)
        _particleDummy.updateMatrix()
        const shade = .58 + t * .32 + cooling * 1.8
        smoke.setColorAt(smoke.count, smokeTint.setRGB(shade, shade, shade))
        smoke.setMatrixAt(smoke.count++, _particleDummy.matrix)
      }
    }
    if (smoke.instanceColor) smoke.instanceColor.needsUpdate = true
    for (const mesh of [fire, sparks, smoke]) {
      mesh.visible = mesh.count > 0
      mesh.instanceMatrix.needsUpdate = mesh.visible
    }
  })

  // Pre-upload particle textures behind loading screen and dispose on unmount
  const { gl } = useThree()
  useEffect(() => {
    try {
      gl.initTexture(fireTexture)
      gl.initTexture(smokeTexture)
      gl.initTexture(emberTexture)
    } catch {
      // Safe fallback
    }
    return () => {
      fireTexture.dispose()
      smokeTexture.dispose()
      emberTexture.dispose()
    }
  }, [gl, fireTexture, smokeTexture, emberTexture])


  return (
    <group name="FireSmokeSystemGroup">
      {/* 1. Flickering Point Light (High Tier Only to avoid multi-light shader cost on Low/Medium) */}
      {qualityConfig?.tier === 'high' && (
        <pointLight
          ref={lightRef}
          color="#E65100"
          intensity={0}
          distance={12}
          decay={2}
        />
      )}

      {/* 2. Layered Fire Particles with Billboarding and Normal Blending (No Additive Blowout) */}
      <instancedMesh
        name="PileFire" ref={fireMeshRef}
        args={[undefined, undefined, 320]}
        frustumCulled={false}
        depthWrite={false}
      >
        <planeGeometry args={[0.55, 1.25]} />
        <meshBasicMaterial
          map={fireTexture}
          transparent
          blending={THREE.NormalBlending}
          opacity={0.82}
          depthWrite={false}
          side={THREE.FrontSide}
        />
      </instancedMesh>

      {/* 3. High Embers with Billboarding */}
      <instancedMesh
        name="WindEmbers" ref={emberMeshRef}
        args={[undefined, undefined, 120]}
        frustumCulled={false}
        depthWrite={false}
      >
        <planeGeometry args={[0.25, 0.25]} />
        <meshBasicMaterial
          map={emberTexture}
          transparent
          blending={THREE.AdditiveBlending}
          depthWrite={false}
          side={THREE.FrontSide}
        />
      </instancedMesh>

      {/* 4. Dense Smoky Plume with Normal Blending, prominent renderOrder */}
      <instancedMesh
        name="VillagePlume" ref={smokeMeshRef}
        args={[undefined, undefined, 320]}
        frustumCulled={false}
        depthWrite={false}
        renderOrder={15}
      >
        <planeGeometry args={[2.0, 2.0]} />
        <meshBasicMaterial
          map={smokeTexture}
          transparent
          blending={THREE.NormalBlending}
          opacity={0.52}
          depthWrite={false}
          side={THREE.FrontSide}
        />
      </instancedMesh>
    </group>
  )
}
