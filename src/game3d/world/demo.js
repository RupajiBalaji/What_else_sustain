import { clamp, seederPose } from './residue.js'
import { PASS_MS, cutterZ } from './harvest.js'

export const duration = 60000
export const starts = [0, 8500, 14000, 22000, 32000, 38000, 52500]
const fires = { straw_1: 14000, straw_2: 15500, straw_3: 17000, straw_5: 18500 }
const empty = []

export function demoFrame(ms) {
  const chapter = starts.filter(start => start <= ms).length - 1
  const harvest = chapter === 0
  const smoke = chapter === 2 || chapter === 3
  const seed = chapter >= 5
  // A slow first close-up, then a time lapse across the entire plot.
  const t = clamp((ms - starts[5]) / (starts[6] - starts[5]))
  const harvestProgress = clamp(ms / PASS_MS)
  return {
    chapter, demoTime: ms,
    seasonPhase: harvest ? 'harvest' : smoke || seed ? 'consequence' : 'decision',
    harvestState: harvest ? 'harvesting' : 'harvested',
    harvestProgress, getHarvestProgress: () => harvestProgress,
    burnState: smoke ? 'burning' : 'idle',
    burnProgress: smoke ? clamp((ms - starts[2]) / 12500) : 0,
    ignitedPiles: smoke ? Object.keys(fires).filter(id => fires[id] <= ms) : empty,
    ignitedAtMapRef: { current: fires },
    isWatchingVillage: chapter === 3,
    activeAlternative: seed ? 'happy_seeder' : null,
    alternativeProgress: t < .15 ? t * .24 : .036 + (t - .15) * .964 / .85,
    altCompleted: chapter === 6,
    isFlyoverActive: false, isChoicePanelOpen: false, isAnyModalOpen: true,
  }
}

export function demoShot(frame, aspect = 1.78, viewportHeight = 720) {
  const { chapter, demoTime, harvestProgress, alternativeProgress } = frame
  const z = cutterZ(harvestProgress)
  const tractor = seederPose(alternativeProgress)
  const seconds = (demoTime - starts[chapter]) / 1000
  switch (chapter) {
    case 0: return [[-9, 6, z + 7], [-19, 1, z - 2]]
    case 1: return [[-5, 3.3, 4 + seconds * .18], [-1, 1, 13]]
    case 2: return [[-7 + seconds * .23, 3.8, 6], [-2, 1.4, 14]]
    case 3: return [[-9 + seconds * .48, 9, 26], [0, 3, 44]]
    case 4: return [[-5, 3.3, 4 + seconds * .18], [-1, 1, 13]]
    case 5:
      if (seconds < 2.15) return [[tractor.x - 4, 4.5, tractor.z - 8], [tractor.x, 1, tractor.z]]
      // Keep the camera still while the tractor changes direction.
      return fieldShot(aspect, viewportHeight)
    default: return fieldShot(aspect, viewportHeight)

  }
}

function fieldShot(aspect, viewportHeight) {
  // Reserve room below the field for playback controls on short screens.
  if (aspect >= 1 && viewportHeight <= 470) {
    const height = aspect < 1.75 ? 65 : 54
    const aim = aspect < 1.75 ? 5 : 12
    return [[-14, height, aim - height * .36], [-14, 0, aim]]
  }
  const height = Math.max(47, 46 / Math.max(.4, aspect))
  const aim = aspect < 1 ? 20 - height * .115 : 16
  return [[-14, height, aim - height * .36], [-14, 0, aim]]
}
