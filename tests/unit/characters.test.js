import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { AnimationMixer } from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { ASSET_MANIFEST } from '../../src/game3d/assets/assetManifest.js'
import { farmerMotion, movementSpeed } from '../../src/game3d/utils/locomotion.js'

for (const id of ['farmer', 'villager_1', 'villager_2']) {
  test(id + ' has a working skeleton and animated joints within the geometry budget', async () => {
    const spec = ASSET_MANIFEST[id]
    const bytes = await readFile(new URL('../../public' + spec.modelUrl, import.meta.url))
    const { scene, animations } = await new GLTFLoader().parseAsync(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength), '')
    const mesh = scene.children[0]
    assert.ok(mesh.isSkinnedMesh)
    assert.ok(mesh.geometry.index.count / 3 <= spec.triangleBudget)
    assert.ok(mesh.skeleton.getBoneByName('RHand'))
    const mixer = new AnimationMixer(scene)
    for (const name of spec.animations) {
      const clip = animations.find(c => c.name === name)
      assert.ok(clip, name)
      const action = mixer.clipAction(clip).play()
      mixer.update(clip.duration * .1)
      const before = mesh.skeleton.bones.map(b => b.quaternion.clone())
      mixer.update(clip.duration * .2)
      assert.ok(mesh.skeleton.bones.some((b,i) => b.quaternion.angleTo(before[i]) > .001), name)
      action.stop()
    }
  })
}

test('sprint inputs and action poses', () => {
  for (const key of ['shiftLeft','shiftRight','touchSprint']) {
    const input = { [key]: true }
    assert.equal(farmerMotion(movementSpeed(input)), 'run')
    input[key] = false
    assert.equal(farmerMotion(movementSpeed(input)), 'walk')
  }
  assert.equal(farmerMotion(0,true), 'torch_light')
  assert.equal(farmerMotion(0,false,'compost'), 'spray')
  assert.equal(farmerMotion(0,false,'mulch'), 'bend')
  assert.equal(farmerMotion(0,false,'happy_seeder'), 'watch')
  assert.equal(farmerMotion(0,false,'bale_sell'), 'wave')
})
