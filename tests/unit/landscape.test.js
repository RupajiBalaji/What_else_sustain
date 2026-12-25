import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createGroundGrid, createHills, branchedTrunk, crown, houseSize } from '../../src/game3d/world/landscape.js'
import { VILLAGE_COLLIDERS_LAYOUT, VILLAGE_HOUSES_LAYOUT, SCALES } from '../../src/game3d/world/layout.js'

test('hills stay outside the level field, buildings and water', () => {
  const hills = createHills()
  const pos = hills.attributes.position
  let peak = 0
  for (let i = 0; i < pos.count; i++) {
    const height = pos.getZ(i)
    if (Math.max(Math.abs(pos.getX(i)), Math.abs(pos.getY(i))) <= 70) assert.equal(height, 0)
    peak = Math.max(height, peak)
  }
  assert.ok(peak > 10)
})

test('tree batches have finite branch and crown geometry with vertex tints', () => {
  const leaves = crown(1.38, 1.16, .96, .82)
  const trunk = branchedTrunk(.4, 2.2, 1.05)
  assert.equal(leaves.attributes.color.count, leaves.attributes.position.count)
  for (const geo of [leaves, trunk]) {
    geo.computeBoundingSphere()
    assert.ok(Number.isFinite(geo.boundingSphere.radius) && geo.boundingSphere.radius > 1)
  }
})

test('all village models have a single floor-anchored mesh with palette UVs', () => {
  for (const variant of [1,2,3]) {
    const buf = readFileSync(new URL('../../public/models/house_' + variant + '.glb', import.meta.url))
    const gltf = JSON.parse(buf.subarray(20, 20 + buf.readUInt32LE(12)).toString())
    assert.equal(gltf.nodes.length, 1)
    const mesh = gltf.meshes[gltf.nodes[0].mesh]
    assert.equal(mesh.primitives.length, 1)
    const attr = mesh.primitives[0].attributes
    assert.ok(Number.isInteger(attr.TEXCOORD_0))
    assert.equal(gltf.accessors[attr.POSITION].min[1], 0)
  }
})

test('all rotated houses match the scale guide and fit their physics boundaries', () => {
  for (const h of VILLAGE_HOUSES_LAYOUT) {
    const [width, height, depth] = houseSize(h)
    const bounds = VILLAGE_COLLIDERS_LAYOUT.find(b => b.id === h.id)
    const c = Math.cos(h.rot)
    const s = Math.abs(Math.sin(h.rot))
    assert.ok(width >= SCALES.HOUSE_WIDTH_MIN && width <= SCALES.HOUSE_WIDTH_MAX)
    assert.ok(height >= SCALES.HOUSE_HEIGHT_MIN && height <= SCALES.HOUSE_HEIGHT_MAX)
    assert.ok(width * c + depth * s <= bounds.maxX - bounds.minX + 1e-6)
    assert.ok(width * s + depth * c <= bounds.maxZ - bounds.minZ + 1e-6)
  }
})

test('village homes use grounded, centered geometry with a lighter phone mesh', async () => {
  const { createVillageHome } = await import('../../src/game3d/world/villageHome.js')
  for (const variant of [1, 2, 3]) {
    const low = createVillageHome(variant, false)
    const high = createVillageHome(variant, true)
    assert.ok(low.attributes.position.count < high.attributes.position.count)
    for (const geo of [low, high]) {
      const {min, max} = geo.boundingBox
      assert.equal(min.y, 0)
      assert.ok(Math.abs(min.x + max.x) < .00001)
      assert.ok(Math.abs(min.z + max.z) < .00001)
      assert.equal(geo.attributes.position.count, geo.attributes.color.count)
      assert.ok(geo.attributes.normal.array.every(Number.isFinite))
      assert.ok(geo.attributes.position.array.every(Number.isFinite))
      assert.ok(geo.attributes.position.count / 3 < 2000)
      geo.dispose()
    }
  }
})

test('mobile ground meshes preserve field bounds and continuous texture mapping', () => {
  for (const segments of [48, 64, 96]) {
    const grid = createGroundGrid(segments)
    const { position, uv } = grid.attributes
    assert.equal(grid.index.count / 3, 2 * segments ** 2)
    grid.computeBoundingBox()
    assert.equal(grid.boundingBox.min.x, -70)
    assert.equal(grid.boundingBox.max.y, 70)
    for (let i = 0; i < position.count; i++) {
      assert.ok(Math.abs(uv.getX(i) - .5 - position.getX(i) / 140) < 1e-6)
      assert.ok(Math.abs(uv.getY(i) - .5 - position.getY(i) / 140) < 1e-6)
      if (i % (segments + 1)) assert.ok(position.getX(i) > position.getX(i - 1))
    }
    grid.dispose()
  }
})
