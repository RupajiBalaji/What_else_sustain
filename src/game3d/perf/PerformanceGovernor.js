// Consume the same timed samples as the HUD. Ignore time spent outside gameplay.
export function createGovernor({ mobile = false } = {}) {
  const tiers = ['low', 'medium', 'high']
  let warmup = 10000
  let slow = 0
  let fast = 0
  let stalled = 0

  return function sample({ active, locked, elapsed, fps, quality, dprScale }) {
    if (!active || locked || elapsed <= 0 || elapsed >= 5000) {
      slow = fast = stalled = 0
      return null
    }
    // At a few frames per second a short interaction can expire between inputs.
    // Require consecutive samples so one shader compilation cannot drop quality.
    const criticalFps = mobile ? 8 : 4
    stalled = fps > 0 && fps < criticalFps ? stalled + 1 : 0
    if (stalled >= 3 && (quality !== 'low' || dprScale > 0.65)) {
      slow = fast = stalled = 0
      return { quality: 'low', dprScale: 0.65 }
    }
    if (warmup > 0) {
      warmup -= elapsed
      return null
    }
    slow = fps < 24 ? slow + elapsed : 0
    fast = fps >= 36 ? fast + elapsed : 0
    const index = tiers.indexOf(quality)
    if (slow >= 5000) {
      slow = 0
      if (dprScale > 0.85) return { quality, dprScale: 0.85 }
      // A tier change must not raise the pixel count on a phone at native DPR.
      if (index > 0) return { quality: tiers[index - 1], dprScale: mobile ? dprScale : 1 }
      if (mobile && dprScale > .75) return { quality, dprScale: .75 }
    }
    if (fast >= 20000) {
      fast = 0
      if (mobile && dprScale < .85) return { quality, dprScale: .85 }
      if (dprScale < 1) return { quality, dprScale: 1 }
      if (mobile && quality === 'medium') return null
      if (index >= 0 && index < tiers.length - 1) return { quality: tiers[index + 1], dprScale: 1 }
    }
    return null
  }
}
