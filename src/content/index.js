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

/**
 * Returns MiniSimSpec by ref (returns null until M3/M4 sims are added).
 */
export function getSim(_ref) {
  return null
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
