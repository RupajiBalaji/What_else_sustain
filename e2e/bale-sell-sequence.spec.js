import { test, expect } from '@playwright/test'
import path from 'path'

async function startToDecision(page) {
  await page.route('**/api/**', async (route) => {
    await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ status: 'ok' }) })
  })
  await page.addInitScript(() => {
    try { localStorage.clear(); sessionStorage.clear() } catch {}
  })
  await page.goto('/?noFpsFallback=1')
  const startBtn = page.locator('[data-testid="start-quick-play-button"], [data-testid="start-3d-button"]').first()
  await startBtn.waitFor({ state: 'visible', timeout: 60000 })
  await startBtn.click()
  const skipQuizBtn = page.locator('button:has-text("Skip for now"), [data-testid="skip-quiz-button"]').first()
  try {
    await skipQuizBtn.waitFor({ state: 'visible', timeout: 4000 })
    await skipQuizBtn.click()
  } catch {}
  await page.locator('[data-testid="in-world-choice-panel"]').waitFor({ state: 'visible', timeout: 30000 })
}

test.describe('Bale & Sell Choreography & Currency Formatting (Round 10 T1/T2)', () => {
  test('bales spawn behind baler, load onto empty truck one-by-one, truck leaves, screenshots captured, and rewind cleans up', async ({ page }) => {
    await startToDecision(page)

    await page.locator('[data-testid="choice-option-bale_sell"]').click({ force: true })
    const confirmBtn = page.locator('[data-testid="confirm-choice-button"]')
    await confirmBtn.waitFor({ state: 'visible', timeout: 10000 })
    await confirmBtn.click({ force: true })

    const vp = page.viewportSize()
    const vpTag = `${vp.width}x${vp.height}`

    const samples = []
    let sawTruckFirstVisible = false
    let loadedWhenTruckFirstVisible = null
    let sawPartialMixedState = false
    let tookLoadingShot = false
    let tookLeavingShot = false
    let prevLoaded = 0

    for (let i = 0; i < 60; i++) {
      const state = await page.evaluate(() => window.__wes_debug?.getBaleSellState?.() || null)
      const isCompleteVisible = await page.locator('[data-testid="continue-to-report-button"]').isVisible().catch(() => false)

      if (state) {
        samples.push(state)

        // Never exceed total 6 bales across field + flying + loaded
        const totalSeen = state.fieldBales + state.flyingBales + state.loadedOnTruck
        expect(totalSeen, `Total bales (${totalSeen}) must never exceed 6`).toBeLessThanOrEqual(6)

        // Monotonic truck loading
        expect(state.loadedOnTruck, `loadedOnTruck must not decrease (${prevLoaded} -> ${state.loadedOnTruck})`).toBeGreaterThanOrEqual(prevLoaded)
        prevLoaded = state.loadedOnTruck

        // First moment truck becomes visible -> bed must be empty (0)
        if (state.truckVisible && !sawTruckFirstVisible) {
          sawTruckFirstVisible = true
          loadedWhenTruckFirstVisible = state.loadedOnTruck
        }

        // Negative control proof: sampler must observe partial state with both loadedOnTruck > 0 AND fieldBales > 0
        if (state.loadedOnTruck > 0 && state.fieldBales > 0) {
          sawPartialMixedState = true
          if (!tookLoadingShot) {
            tookLoadingShot = true
            await page.screenshot({ path: path.join('tests/screenshots', `${vpTag}-r10-loading.png`) })
          }
        }

        // Capture truck leaving screenshot
        if (!tookLeavingShot && state.progress >= 0.75 && state.truckVisible) {
          tookLeavingShot = true
          await page.screenshot({ path: path.join('tests/screenshots', `${vpTag}-r10-leaving.png`) })
        }
      }

      if (isCompleteVisible && state && state.progress >= 1.0) {
        break
      }
      await page.waitForTimeout(500)
    }

    await page.locator('[data-testid="continue-to-report-button"]').waitFor({ state: 'visible', timeout: 15000 })
    await page.waitForTimeout(300)
    const endState = await page.evaluate(() => window.__wes_debug?.getBaleSellState?.() || null)
    await page.screenshot({ path: path.join('tests/screenshots', `${vpTag}-r10-end.png`) })

    // Verify rupee counter never shows "+₹-"
    const hudText = await page.locator('[data-testid="rupee-counter-hud"]').innerText().catch(() => '')
    expect(hudText).not.toContain('+₹-')

    // Core choreography assertions
    expect(sawTruckFirstVisible, 'Truck must become visible during loading').toBe(true)
    expect(loadedWhenTruckFirstVisible, 'loadedOnTruck must be 0 when truck first appears').toBe(0)

    const maxFieldBales = Math.max(...samples.map((s) => s.fieldBales))
    const minFieldBalesBeforeLoad = Math.min(...samples.slice(0, 2).map((s) => s.fieldBales))
    expect(minFieldBalesBeforeLoad, 'Field bales must start at 0 or ramp up from 0').toBeLessThan(maxFieldBales)
    expect(maxFieldBales, 'Field bales must increase as baler works').toBeGreaterThanOrEqual(3)

    const maxLoaded = Math.max(...samples.map((s) => s.loadedOnTruck))
    expect(maxLoaded, 'loadedOnTruck must reach all 6 bales').toBe(6)

    // Negative control: partial mixed state observed
    expect(sawPartialMixedState, 'Sampler must observe partial state (loadedOnTruck > 0 && fieldBales > 0)').toBe(true)

    // End state: 0 bales in field and truck hidden or > 40m from loading spot (1.8, 12.2)
    expect(endState, 'End state must be available').toBeTruthy()
    expect(endState.fieldBales, 'At end, fieldBales must be 0').toBe(0)
    const distFromSpot = Math.hypot(endState.truckPos[0] - 1.8, endState.truckPos[1] - 12.2)
    expect(!endState.truckVisible || distFromSpot > 40, `Truck must be hidden or > 40m away at end (visible=${endState.truckVisible}, dist=${distFromSpot.toFixed(1)}m)`).toBe(true)

    // Screenshots captured
    expect(tookLoadingShot, 'Loading screenshot must be captured').toBe(true)
    expect(tookLeavingShot, 'Leaving screenshot must be captured').toBe(true)

    // Rewind after Bale & Sell must restore scene with no leftover bales or truck
    await page.locator('[data-testid="what-else-rewind-button"]').click({ force: true })
    await page.locator('[data-testid="in-world-choice-panel"]').waitFor({ state: 'visible', timeout: 15000 })
    const afterRewindState = await page.evaluate(() => window.__wes_debug?.getBaleSellState?.() || null)
    if (afterRewindState) {
      expect(afterRewindState.fieldBales, 'After rewind, fieldBales must be 0').toBe(0)
      expect(afterRewindState.flyingBales, 'After rewind, flyingBales must be 0').toBe(0)
      expect(afterRewindState.loadedOnTruck, 'After rewind, loadedOnTruck must be 0').toBe(0)
      expect(afterRewindState.truckVisible, 'After rewind, truckVisible must be false').toBe(false)
      expect(afterRewindState.balerVisible, 'After rewind, balerVisible must be false').toBe(false)
    }
  })
})
