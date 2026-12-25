// World units per second. Automated tours keep their own speed and route.
export const WALK_SPEED = 2.1
export const SPRINT_SPEED = 5.5

export function movementSpeed(input) {
  return input.shiftLeft || input.shiftRight || input.touchSprint ? SPRINT_SPEED : WALK_SPEED
}

export function farmerMotion(speed, lighting, alternative) {
  if (speed > 3) return 'run'
  if (speed > .15) return 'walk'
  if (lighting) return 'torch_light'
  switch (alternative) {
    case 'compost': return 'spray'
    case 'mulch': return 'bend'
    case 'happy_seeder': return 'watch'
    case 'bale_sell': return 'wave'
    default: return 'idle'
  }
}
