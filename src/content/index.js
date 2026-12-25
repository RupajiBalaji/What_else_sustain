/**
 * Public API of src/content/ (M1).
 * Content never imports src/core, src/modules, src/app, or React.
 */
import sourcesData from './sources.json' with { type: 'json' }
import kitchenFoodScraps from './mistakes/kitchen_food_scraps_bin.json' with { type: 'json' }
import kitchenOvercooking from './mistakes/kitchen_overcooking.json' with { type: 'json' }
import plasticBottles from './mistakes/plastic_single_use_bottles.json' with { type: 'json' }
import plasticBags from './mistakes/plastic_bags_mixed.json' with { type: 'json' }
import waterTaps from './mistakes/water_running_taps.json' with { type: 'json' }
import powerStandby from './mistakes/power_standby.json' with { type: 'json' }
import wasteMixed from './mistakes/waste_mixed_wet_dry.json' with { type: 'json' }
import wasteBurningLeaves from './mistakes/waste_burning_leaves_garbage.json' with { type: 'json' }
import wasteEwaste from './mistakes/waste_ewaste_bin.json' with { type: 'json' }
import farmBurning from './mistakes/farm_burning_crop_residue.json' with { type: 'json' }

let cachedQuestions = null
const cachedSims = new Map()

const MISTAKES = [
  kitchenFoodScraps,
  kitchenOvercooking,
  plasticBottles,
  plasticBags,
  waterTaps,
  powerStandby,
  wasteMixed,
  wasteBurningLeaves,
  wasteEwaste,
  farmBurning,
]

const MISTAKES_BY_ID = new Map(MISTAKES.map((m) => [m.id, m]))
const SOURCES_BY_ID = new Map(sourcesData.map((s) => [s.id, s]))

export function getMistakes() {
  return MISTAKES
}

export function getMistake(id) {
  return MISTAKES_BY_ID.get(id) || null
}

export async function loadQuestions() {
  if (cachedQuestions) return cachedQuestions
  const mod = await import('./questions/questions.json', { with: { type: 'json' } })
  cachedQuestions = mod.default || mod
  return cachedQuestions
}

export function getQuestions() {
  return cachedQuestions || []
}

export function getSources() {
  return sourcesData
}

export function getSource(id) {
  return SOURCES_BY_ID.get(id) || null
}

const SIM_LOADERS = {
  plastic_single_use_bottles: () => import('./sims/plastic_single_use_bottles.json', { with: { type: 'json' } }),
  kitchen_food_scraps_bin: () => import('./sims/kitchen_food_scraps_bin.json', { with: { type: 'json' } }),
  kitchen_overcooking: () => import('./sims/kitchen_overcooking.json', { with: { type: 'json' } }),
  plastic_bags_mixed: () => import('./sims/plastic_bags_mixed.json', { with: { type: 'json' } }),
  water_running_taps: () => import('./sims/water_running_taps.json', { with: { type: 'json' } }),
  power_standby: () => import('./sims/power_standby.json', { with: { type: 'json' } }),
  waste_mixed_wet_dry: () => import('./sims/waste_mixed_wet_dry.json', { with: { type: 'json' } }),
  waste_burning_leaves_garbage: () => import('./sims/waste_burning_leaves_garbage.json', { with: { type: 'json' } }),
  waste_ewaste_bin: () => import('./sims/waste_ewaste_bin.json', { with: { type: 'json' } }),
}

/**
 * Dynamically loads a MiniSimSpec by ref and caches it.
 */
export async function loadSim(ref) {
  if (!hasSim(ref)) return null
  if (cachedSims.has(ref)) return cachedSims.get(ref)
  try {
    const mod = await SIM_LOADERS[ref]()
    const spec = mod.default || mod
    cachedSims.set(ref, spec)
    return spec
  } catch {
    return null
  }
}

/**
 * Returns true if a MiniSimSpec loader exists for ref.
 */
export function hasSim(ref) {
  return Boolean(ref && (cachedSims.has(ref) || Object.hasOwn(SIM_LOADERS, ref)))
}

/**
 * Returns cached MiniSimSpec by ref (or null if not yet loaded).
 */
export function getSim(ref) {
  return cachedSims.get(ref) || null
}

/**
 * Renders a Figure contract into a pure display object (without React):
 * { label, valueText, basisLabel, sourceTitle } | null
 */
export function formatFigureDisplay(figure, label = '') {
  if (!figure) return null
  const valueText =
    figure.value !== undefined
      ? `${figure.value} ${figure.unit}`
      : Array.isArray(figure.range)
        ? `${figure.range[0]}–${figure.range[1]} ${figure.unit}`
        : ''

  if (figure.basis === 'sourced') {
    const src = figure.sourceId ? getSource(figure.sourceId) : null
    return {
      label,
      valueText,
      basisLabel: 'sourced',
      sourceTitle: src ? src.title : figure.sourceId || '',
    }
  }

  return {
    label,
    valueText,
    basisLabel: 'game estimate',
    sourceTitle: '',
  }
}
