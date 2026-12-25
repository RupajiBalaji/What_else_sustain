import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { SCALES } from './layout.js'
import * as THREE from 'three'

// Concentrate samples around field boundaries, roads and village shadows.
// Preserve world-space UVs so the soil grain does not stretch at the edges.
export function createGroundGrid(segments) {
  const geo = new THREE.PlaneGeometry(140, 140, segments, segments)
  if (segments >= 96) return geo
  const { position, uv } = geo.attributes
  function focus(t, start, end) {
    if (t < .2) return -70 + (start + 70) * t / .2
    if (t > .8) return end + (70 - end) * (t - .8) / .2
    return start + (end - start) * (t - .2) / .6
  }
  for (let i = 0; i < position.count; i++) {
    const x = focus(uv.getX(i), -34, 22)
    const z = focus(1 - uv.getY(i), -6, 50)
    position.setXY(i, x, -z)
    uv.setXY(i, .5 + x / 140, .5 - z / 140)
  }
  return geo
}

export function createHills(segments = 64) {
  const geo = new THREE.PlaneGeometry(260, 260, segments, segments)
  const count = geo.attributes.position.count
  const colors = new Float32Array(count * 3)
  const pos = geo.attributes.position

  const c1 = new THREE.Color('#5d703e')
  const c2 = new THREE.Color('#969653')
  const finalColor = new THREE.Color()

  for (let i = 0; i < count; i++) {
    const x = pos.getX(i)
    const y = pos.getY(i)
    // Begin outside the playable square and canal. The central plane stays flat.
    const rim = THREE.MathUtils.smoothstep(Math.max(Math.abs(x), Math.abs(y)), 70, 104)
    const ridge = 10 + 4 * Math.sin(.086 * x + .045 * y) + 3 * Math.cos(.135 * y - .063 * x)
    pos.setZ(i, rim * ridge)
    const t = THREE.MathUtils.clamp((Math.sin(x * 0.03) * Math.cos(y * 0.03) + 1.0) * 0.5, 0, 1)
    finalColor.lerpColors(c1, c2, t)

    colors[i * 3] = finalColor.r
    colors[i * 3 + 1] = finalColor.g
    colors[i * 3 + 2] = finalColor.b
  }

  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3))
  geo.computeVertexNormals()
  return geo
}

// Merge each silhouette once so branches and crown clusters share two draws per species.
export function branchedTrunk(radius, height, reach) {
  const stem = new THREE.CylinderGeometry(radius * .49, radius, height, 7)
  const parts = [stem]
  for (let i = 0; i < 3; i++) {
    const tilt = Math.atan2(reach, .88)
    const branch = new THREE.CylinderGeometry(.065, radius * .48, Math.hypot(reach, .88), 5)
    branch.rotateZ(-tilt).translate(reach / 2, height / 2 - .16 + i * .12, 0).rotateY(i * 2.094)
    parts.push(branch)
  }
  return mergeGeometries(parts)
}

export function crown(width, height, spread, rise) {
  const pieces = []
  for (let i = 0; i < 4; i++) {
    const a = i * 2.094
    const cluster = new THREE.DodecahedronGeometry(1)
    const scale = i === 3 ? 1.18 : 1 - i * .055
    cluster.scale(width * scale, height * scale, width * .91 * scale)
      .rotateY(a + .45)
      .translate(i === 3 ? 0 : spread * Math.cos(a), i === 3 ? rise : .13 * i - .22, i === 3 ? 0 : -spread * Math.sin(a))
    const p = cluster.attributes.position
    const colors = new Float32Array(p.count * 3)
    for (let j = 0; j < p.count; j++) {
      const light = THREE.MathUtils.clamp(.8 + p.getY(j) * .23 + .05 * i, .46, 1.4)
      colors.set([light * light, light, .85 * light], j * 3)
    }
    cluster.setAttribute('color', new THREE.BufferAttribute(colors, 3))
    pieces.push(cluster)
  }
  return mergeGeometries(pieces)
}

// Fit a rotated home inside its existing physics footprint, including roof overhang.
export function houseSize(h) {
  const width = SCALES.HOUSE_TARGET_WIDTH * h.s / 1.6
  const depth = Math.min(4.9, (6.4 - Math.abs(Math.sin(h.rot)) * width) / Math.cos(h.rot))
  return [width, SCALES.HOUSE_TARGET_HEIGHT * h.s / 1.6, depth]
}
