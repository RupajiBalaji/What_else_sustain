/**
 * Single source of truth for the Landing Page (derived from src/content/index.js in A3-4).
 */
import { getMistakes, hasSim } from '../../content/index.js'

export const PATHS = [
  {
    id: 'farmer',
    available: true,
    labelKey: 'profile.roleFarmer',
    descKey: 'landing.pathFarmerDesc',
    startWithKey: 'landing.pathFarmerStart',
  },
  {
    id: 'student',
    available: true,
    labelKey: 'profile.roleStudent',
    descKey: 'landing.pathStudentDesc',
    startWithKey: 'landing.pathStudentStart',
  },
  {
    id: 'homemaker',
    available: true,
    labelKey: 'landing.pathHomemakerTitle',
    descKey: 'landing.pathHomemakerDesc',
    startWithKey: 'landing.pathHomemakerStart',
  },
  {
    id: 'citizen',
    available: true,
    labelKey: 'profile.roleCitizen',
    descKey: 'landing.pathCitizenDesc',
    startWithKey: 'landing.pathCitizenStart',
  },
]

export const AREAS = [
  { id: 'kitchen', labelKey: 'landing.areaKitchen' },
  { id: 'plastic', labelKey: 'landing.areaPlastic' },
  { id: 'water_power', labelKey: 'landing.areaWaterPower' },
  { id: 'waste', labelKey: 'landing.areaWaste' },
  { id: 'farm', labelKey: 'landing.areaFarm' },
]

export function landingActivity(m) {
  const tier = m.simulation?.tier
  const available = tier === '3d' || (tier === 'mini' && Boolean(hasSim(m.simulation?.ref)))
  return {
    id: m.id,
    area: m.area,
    title: m.title,
    summary: m.summary,
    available,
    launchTarget: available ? m.simulation?.ref || null : null,
  }
}

export const PLANNED_MISTAKES = getMistakes().map(landingActivity)

export const HERO_SCREENSHOTS = [
  {
    id: 'mistake',
    src: '/intro/step-burn-640.webp',
    srcSet: '/intro/step-burn-640.webp 640w, /intro/step-burn-1280.webp 1280w',
    captionKey: 'landing.capMistake',
    altKey: 'landing.altBurn',
  },
  {
    id: 'consequence',
    src: '/intro/step-smoke-640.webp',
    srcSet: '/intro/step-smoke-640.webp 640w, /intro/step-smoke-1280.webp 1280w',
    captionKey: 'landing.capConsequence',
    altKey: 'landing.altSmoke',
  },
  {
    id: 'what_else',
    src: '/intro/step-seeder-640.webp',
    srcSet: '/intro/step-seeder-640.webp 640w, /intro/step-seeder-1280.webp 1280w',
    captionKey: 'landing.capWhatElse',
    altKey: 'landing.altSeeder',
  },
]

export const SDGS = []

export function getMistakeCounts() {
  const totalPlanned = PLANNED_MISTAKES.length
  const playableTargets = new Set(
    PLANNED_MISTAKES.filter((m) => m.available && m.launchTarget).map((m) => m.launchTarget)
  )
  return { totalPlanned, playableNow: playableTargets.size }
}
