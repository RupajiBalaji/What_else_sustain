import { useEffect, useMemo, useState } from 'react'
import { AnimationMixer } from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { clone } from 'three/addons/utils/SkeletonUtils.js'
import { ASSET_MANIFEST } from './assetManifest'

const sources = new Map()

// Share immutable buffers, never a skeleton or an animation clock.
export function useCharacter(id, shadows) {
  const url = ASSET_MANIFEST[id].modelUrl
  const [source, setSource] = useState(null)
  useEffect(() => {
    let mounted = true
    if (!sources.has(url)) sources.set(url, new GLTFLoader().loadAsync(url))
    sources.get(url).then(model => {
      if (mounted) setSource(model)
    }).catch(() => {
      sources.delete(url)
      // The procedural actor remains usable if the device is offline.
    })
    return () => { mounted = false }
  }, [url])

  const actor = useMemo(() => {
    if (!source) return null
    const scene = clone(source.scene)
    const mixer = new AnimationMixer(scene)
    const actions = new Map(source.animations.map(clip => [clip.name, mixer.clipAction(clip)]))
    const hand = scene.getObjectByName('RHand')
    const spine = scene.getObjectByName('Spine')
    if (!hand || !spine || !actions.has('idle')) return null
    let current
    return {
      scene, hand, spine, mixer,
      update(name, dt, rate = 1) {
        const next = actions.get(name) || actions.get('idle')
        if (current !== next) {
          next.reset()
          if (current) {
            current.fadeOut(.16)
            next.fadeIn(.16)
          }
          current = next.play()
          scene.userData.motion = name
        }
        current.timeScale = rate
        mixer.update(Math.min(dt, .25))
      }
    }
  }, [source])

  useEffect(() => {
    actor?.scene.traverse(node => {
      if (node.isMesh) node.castShadow = node.receiveShadow = shadows
    })
  }, [actor, shadows])
  useEffect(() => () => {
    if (!actor) return
    actor.mixer.stopAllAction()
    actor.mixer.uncacheRoot(actor.scene)
    actor.scene.traverse(node => node.skeleton?.dispose())
  }, [actor])
  return actor
}
