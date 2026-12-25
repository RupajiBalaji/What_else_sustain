/**
 * Central Quality Tier Configurations for What Else Sustain 3D Farm.
 * Controls shadow resolution, particle counts, shader complexity,
 * instance counts, pixel ratio caps, and post-processing features.
 */

export const QUALITY_TIERS = {
  low: {
    tier: 'low',
    groundSegments: 48,
    hillSegments: 32,
    canalSegments: [6, 28],
    label: 'Low',
    shadows: false,
    shadowMapSize: 0,
    maxPixelRatio: 1.0,
    // Particle caps
    fireParticles: 32,
    smokeParticles: 64,
    emberParticles: 14,
    // Instancing density
    cropRows: 8,
    cropCols: 8,
    grassTuftsCount: 56,
    treeCount: 15,
    // Visual effects
    lightShafts: false,
    heatShimmer: false,
    filmGrain: false,
    waterShader: 'simple',
    windVertexWave: false,
    fogDensityFactor: 0.8
  },
  medium: {
    tier: 'medium',
    groundSegments: 64,
    hillSegments: 48,
    canalSegments: [14, 82],
    label: 'Medium',
    shadows: false,
    shadowMapSize: 0,
    maxPixelRatio: 1.25,
    // Particle caps
    fireParticles: 52,
    smokeParticles: 110,
    emberParticles: 24,
    // Instancing density
    cropRows: 12,
    cropCols: 12,
    grassTuftsCount: 110,
    treeCount: 22,
    // Visual effects
    lightShafts: false,
    heatShimmer: false,
    filmGrain: false,
    waterShader: 'animated',
    windVertexWave: true,
    fogDensityFactor: 1.0
  },
  high: {
    tier: 'high',
    groundSegments: 96,
    hillSegments: 64,
    canalSegments: [24, 128],
    label: 'High',
    shadows: true,
    shadowMapSize: 1024,
    maxPixelRatio: 1.5,
    // Particle caps
    fireParticles: 76,
    smokeParticles: 160,
    emberParticles: 40,
    // Instancing density
    cropRows: 18,
    cropCols: 18,
    grassTuftsCount: 220,
    treeCount: 34,
    // Visual effects
    lightShafts: true,
    heatShimmer: true,
    filmGrain: true,
    waterShader: 'full',
    windVertexWave: true,
    fogDensityFactor: 1.0
  }
}

/**
 * Auto-detect the initial quality tier based on device hardware capabilities:
 * - RAM (navigator.deviceMemory)
 * - CPU Cores (navigator.hardwareConcurrency)
 * - Screen size / mobile viewport
 */
export function autoDetectQualityTier() {
  if (typeof window === 'undefined') return 'medium'

  try {
    const memory = navigator.deviceMemory || 4 // In GB
    const cores = navigator.hardwareConcurrency || 4
    const isMobile = window.innerWidth < 640 || /Android|iPhone|iPad|iPod/i.test(navigator.userAgent)

    // Budget device or very low memory
    if (memory < 3 || cores < 4) {
      return 'low'
    }

    // Mid-range mobile or tablet
    if (isMobile) {
      return memory >= 6 && cores >= 6 ? 'medium' : 'low'
    }

    // Desktop
    if (memory >= 8 && cores >= 6) {
      return 'high'
    }

    return 'medium'
  } catch {
    return 'medium'
  }
}

export function getQualityConfig(tier) {
  return QUALITY_TIERS[tier] || QUALITY_TIERS.medium
}
