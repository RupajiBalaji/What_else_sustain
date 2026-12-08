/**
 * Single source of truth for the Landing Page (L1-3).
 * Later modules flip `available` / `sdgs` flags here without changing layout code.
 */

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
    available: false,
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

export const PLANNED_MISTAKES = [
  {
    id: 'kitchen_food_scraps',
    area: 'kitchen',
    titleKey: 'landing.mFoodScrapsTitle',
    descKey: 'landing.mFoodScrapsDesc',
    available: false,
    launchTarget: null,
  },
  {
    id: 'kitchen_overcooking',
    area: 'kitchen',
    titleKey: 'landing.mOvercookingTitle',
    descKey: 'landing.mOvercookingDesc',
    available: false,
    launchTarget: null,
  },
  {
    id: 'plastic_bottles',
    area: 'plastic',
    titleKey: 'landing.mPlasticBottlesTitle',
    descKey: 'landing.mPlasticBottlesDesc',
    available: false,
    launchTarget: null,
  },
  {
    id: 'plastic_carry_bags',
    area: 'plastic',
    titleKey: 'landing.mCarryBagsTitle',
    descKey: 'landing.mCarryBagsDesc',
    available: false,
    launchTarget: null,
  },
  {
    id: 'water_running_taps',
    area: 'water_power',
    titleKey: 'landing.mRunningTapsTitle',
    descKey: 'landing.mRunningTapsDesc',
    available: false,
    launchTarget: null,
  },
  {
    id: 'power_standby',
    area: 'water_power',
    titleKey: 'landing.mStandbyTitle',
    descKey: 'landing.mStandbyDesc',
    available: false,
    launchTarget: null,
  },
  {
    id: 'waste_mixing',
    area: 'waste',
    titleKey: 'landing.mWasteMixingTitle',
    descKey: 'landing.mWasteMixingDesc',
    available: false,
    launchTarget: null,
  },
  {
    id: 'waste_burning_leaves',
    area: 'waste',
    titleKey: 'landing.mBurningLeavesTitle',
    descKey: 'landing.mBurningLeavesDesc',
    available: false,
    launchTarget: null,
  },
  {
    id: 'waste_ewaste_bin',
    area: 'waste',
    titleKey: 'landing.mEwasteTitle',
    descKey: 'landing.mEwasteDesc',
    available: false,
    launchTarget: null,
  },
  {
    id: 'farm_burning_residue',
    area: 'farm',
    titleKey: 'landing.mFarmBurnTitle',
    descKey: 'landing.mFarmBurnDesc',
    available: true,
    launchTarget: 'farm_3d',
  },
  {
    id: 'farm_straw_alternatives',
    area: 'farm',
    titleKey: 'landing.mFarmStrawAltTitle',
    descKey: 'landing.mFarmStrawAltDesc',
    available: true,
    launchTarget: 'farm_3d',
  },
  {
    id: 'farm_pump_timing',
    area: 'farm',
    titleKey: 'landing.mFarmPumpTitle',
    descKey: 'landing.mFarmPumpDesc',
    available: false,
    launchTarget: null,
  },
]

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

// UN SDG numbers confirmed by founder; empty by default.
export const SDGS = []

export function getMistakeCounts() {
  const totalPlanned = PLANNED_MISTAKES.length
  const playableTargets = new Set(
    PLANNED_MISTAKES.filter((m) => m.available && m.launchTarget).map((m) => m.launchTarget)
  )
  return { totalPlanned, playableNow: playableTargets.size }
}
