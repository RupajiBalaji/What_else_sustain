// Loaded by the farm only. Share the WASM module, never a mutable scene.
let ready
export function loadRapier() {
  ready ??= import('@dimforge/rapier3d-compat').then(async ({ default: R }) => {
    await R.init()
    return R
  }).catch(error => {
    ready = undefined
    throw error
  })
  return ready
}

const orientation = { x: 0, y: 0, z: 0, w: 1 }
const clearance = .005

// The farm is flat. Sweep a circular footprint at waist height against upright
// obstacles, then project the remaining motion onto the contact tangent.
export function createMovementWorld(R, obstacles, radius) {
  const world = new R.World({ x: 0, y: 0, z: 0 })
  const footprint = new R.Ball(radius)
  const bales = new Map()
  for (const o of obstacles) {
    const shape = o.radius
      ? R.ColliderDesc.cylinder(1, o.radius).setTranslation(o.x, 1, o.z)
      : R.ColliderDesc.cuboid((o.maxX-o.minX)/2, 1, (o.maxZ-o.minZ)/2)
        .setTranslation((o.maxX+o.minX)/2, 1, (o.maxZ+o.minZ)/2)
    const collider = world.createCollider(shape)
    if (o.movable) bales.set(collider.handle, { state: o, shape: new R.Ball(o.radius) })
  }
  world.updateSceneQueries()
  const origin = { x: 0, y: 1, z: 0 }
  const motion = { x: 0, y: 0, z: 0 }
  function push(hit, dx, dz) {
    const bale = bales.get(hit.collider.handle)
    if (!bale) return 0
    const { state, shape } = bale
    const from = { x: state.x, y: 1, z: state.z }
    const direction = { x: dx, y: 0, z: dz }
    const stop = world.castShape(from, orientation, direction, shape, 1, false,
      undefined, undefined, hit.collider)
    const travel = stop ? Math.max(0, stop.toi - clearance / Math.hypot(dx, dz)) : 1
    state.x += dx * travel
    state.z += dz * travel
    state.roll += dz * travel / state.radius
    hit.collider.setTranslation({ x: state.x, y: 1, z: state.z })
    world.updateSceneQueries()
    return travel
  }
  return {
    move(pos, velocity, delta) {
      const dt = Math.min(.1, Math.max(0, delta))
      motion.x = velocity.x * dt
      motion.z = velocity.z * dt
      for (let i = 0; i < 3; i++) {
        const length = Math.hypot(motion.x, motion.z)
        if (length < 1e-6) break
        origin.x = pos.x
        origin.z = pos.z
        const hit = world.castShape(origin, orientation, motion, footprint, 1, false)
        if (!hit) {
          pos.x += motion.x
          pos.z += motion.z
          break
        }
        const travel = Math.max(0, hit.toi - clearance / length)
        pos.x += motion.x * travel
        pos.z += motion.z * travel
        const { x, z } = hit.normal1
        const normalSq = x*x + z*z
        if (normalSq < 1e-6) break
        const inward = Math.min(0, (motion.x*x + motion.z*z) / normalSq)
        // Push along the contact normal only. The bale rolls along Z and
        // offers more resistance sliding sideways along its cylinder axis.
        if (inward < -1e-5 && bales.has(hit.collider.handle)) {
          const force = inward * (1 - travel) * (.25 + .38 * z*z)
          const amount = push(hit, force*x, force*z)
          pos.x += force*x*amount
          pos.z += force*z*amount
        }
        motion.x = (motion.x - inward*x) * (1 - travel)
        motion.z = (motion.z - inward*z) * (1 - travel)
      }
    },
    dispose: () => world.free()
  }
}
