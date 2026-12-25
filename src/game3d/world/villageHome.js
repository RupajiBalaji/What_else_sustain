import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

// Local coordinates face the farm (-Z). Bake the detail into a single coloured
// mesh per variant so the whole village needs just three instanced draws.
export function createVillageHome(variant, detailed) {
  const parts = []
  const wall = ['#f1d9ae', '#ebc699', '#e5dfc9'][variant - 1]
  const trim = ['#376461', '#714335', '#3b5361'][variant - 1]
  const clay = ['#bd5535', '#a14329', '#c4603d'][variant - 1]
  const timber = '#593624'
  const earth = '#93553c'
  const tile = '#d47a50'
  const dark = '#30211e'
  const add = (shape, tint, x, y, z) => {
    const geo = shape.index ? shape.toNonIndexed() : shape
    const rgb = new THREE.Color(tint)
    const colors = new Float32Array(geo.attributes.position.count * 3)
    for (let i = 0; i < colors.length; i += 3) rgb.toArray(colors, i)
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3))
    parts.push(geo.translate(x, y, z))
  }
  const box = (color, x, y, z, w, h, d, tilt = 0) =>
    add(new THREE.BoxGeometry(w, h, d).rotateX(tilt), color, x, y, z)

  // Raised lime-plastered plinth, veranda floor, coloured dado and entrance step.
  box('#97775b', 0, .14, 0, 5.55, .28, 4.36)
  box('#d2b08a', 0, .29, 0, 5.62, .08, 4.42)
  box(wall, 0, 1.72, .48, 5.32, 2.8, 3.1)
  box(earth, 0, .55, .48, 5.36, .46, 3.14)
  box('#f7e5be', 0, .81, .48, 5.37, .065, 3.15)
  const door = [0, -.82, .82][variant - 1]
  box('#b29877', door, .09, -2.31, 1.58, .18, .36)
  box(timber, door, 1.42, -1.11, 1.17, 2.19, .12)
  box(trim, door, 1.37, -1.18, .96, 2.07, .04)
  box(dark, door, 1.37, -1.21, .025, 2.07, .03)
  box('#d8a248', door + .1, 1.31, -1.25, .07, .15, .055)
  for (const side of [-1, 1]) {
    const x = side * 1.84
    box(timber, x, 1.74, -1.13, .9, 1.17, .13)
    box(dark, x, 1.74, -1.21, .75, 1.01, .04)
    box('#eac89a', x, 1.12, -1.22, 1.07, .09, .28)
    box(trim, side * 2.69, 1.78, .55, .1, 1.15, 1.04)
    box(dark, side * 2.75, 1.78, .55, .04, .97, .86)
    box(clay, side * 2.81, 2.46, .55, .4, .1, 1.36)
    for (const dir of [-1, 1]) {
      box(trim, x + dir * .54, 1.74, -1.18, .25, 1.13, .09)
      box('#b6a083', x + dir * .14, 1.74, -1.25, .035, 1, .04)
    }
  }
  // Split the shaded frontage into bays, keeping the doorway clear.
  for (const x of [-2.48, door > 0 ? -.58 : 1, 2.48]) {
    box(timber, x, 1.5, -1.99, .14, 2.4, .14)
    box(earth, x, .59, -1.99, .29, .52, .29)
    box(wall, x, .87, -1.99, .33, .09, .33)
  }
  box(timber, 0, 2.63, -1.99, 5.6, .18, .2)

  // Solid gable ends close the roof. The two pitched slopes and lean-to
  // carry overlapping tile courses, with raised seams on upper tiers.
  const peak = 4.43 + (variant - 2) * .14
  const gable = new THREE.Shape()
  gable.moveTo(-1.07, 3.1)
  gable.lineTo(.48, peak)
  gable.lineTo(2.03, 3.1)
  gable.closePath()
  add(new THREE.ExtrudeGeometry(gable, {depth:5.32, bevelEnabled:false}).rotateY(-Math.PI / 2), wall, 2.66, 0, 0)
  function slope(z1, y1, z2, y2, rows) {
    const angle = -Math.atan2(y2 - y1, z2 - z1)
    const length = Math.hypot(y2 - y1, z2 - z1)
    const y = (y1 + y2) / 2
    const z = (z1 + z2) / 2
    box(clay, 0, y, z, 6, .14, length, angle)
    for (let i = 0; i < rows; i++) {
      const t = (i + .5) / rows
      box(i % 3 ? clay : tile, 0, y1 + t * (y2 - y1) + .094, z1 + t * (z2 - z1), 6, .05, .065, angle)
    }
    if (detailed) {
      for (let i = -12; i <= 12; i++) {
        box(i % 4 ? '#cb6944' : '#a9492f', i * .245, y + .11, z, .065, .052, length, angle)
      }
    }
  }
  slope(-1.43, 2.88, .48, peak, 8)
  slope(.48, peak, 2.39, 2.88, 8)
  slope(-2.49, 2.61, -1.04, 3.03, 5)
  add(new THREE.CylinderGeometry(.14, .14, 6, 8).rotateZ(Math.PI / 2), tile, 0, peak + .05, .48)
  const geo = mergeGeometries(parts)
  geo.computeBoundingBox()
  const center = geo.boundingBox.getCenter(new THREE.Vector3())
  geo.translate(-center.x, -geo.boundingBox.min.y, -center.z)
  return geo
}
