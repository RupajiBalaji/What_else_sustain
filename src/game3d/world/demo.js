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
    alternativeProgress: clamp((ms - starts[5]) / (starts[6] - starts[5])),
    altCompleted: chapter === 6,
    isFlyoverActive: false, isChoicePanelOpen: false, isAnyModalOpen: true,
  }
}

export function demoShot(frame) {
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
    case 5: return [[tractor.x - 4, 3.9, tractor.z - 7], [tractor.x, 1, tractor.z]]
    default: return [[-10, 6 + seconds * .3, 6], [-3, 1, 17]]
  }
}
