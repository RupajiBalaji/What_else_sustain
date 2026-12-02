import test from 'node:test'
import assert from 'node:assert/strict'
import { QUALITY_TIERS } from '../../src/game3d/config/qualityConfig.js'

const MAX_PARTICLES_BY_TIER = {
  low: 120,
  medium: 200,
  high: 290
}

test('P7: quality tiers respect DPR, shadow, and particle caps', () => {
  assert.equal(QUALITY_TIERS.low.maxPixelRatio, 1.0)
  assert.equal(QUALITY_TIERS.low.shadows, false)
  assert.ok(QUALITY_TIERS.medium.maxPixelRatio <= 1.5)
  assert.equal(QUALITY_TIERS.medium.shadows, false)
  assert.ok(QUALITY_TIERS.high.maxPixelRatio <= 1.5)

  for (const tier of ['low', 'medium', 'high']) {
    const cfg = QUALITY_TIERS[tier]
    const totalParticles = cfg.fireParticles + cfg.smokeParticles + cfg.emberParticles
    assert.ok(
      totalParticles <= MAX_PARTICLES_BY_TIER[tier],
      `${tier} total particles (${totalParticles}) exceeds cap (${MAX_PARTICLES_BY_TIER[tier]})`
    )
  }

  // Negative control: exceeding cap must fail check
  const overCap = QUALITY_TIERS.low.fireParticles + QUALITY_TIERS.low.smokeParticles + 500
  assert.equal(overCap <= MAX_PARTICLES_BY_TIER.low, false)
})
