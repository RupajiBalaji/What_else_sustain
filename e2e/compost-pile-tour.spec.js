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

const PILE_COORDS = {
  straw_1: [-3.2, 12.5],
  straw_2: [3.8, 15.0],
  straw_3: [-6.5, 18.0],
  straw_4: [-14.0, 14.0],
  straw_5: [-4.5, 24.0],
  straw_6: [-16.0, 26.0],
  straw_7: [-10.0, 32.0],
  straw_8: [2.5, 26.0]
}

test.describe('Compost Pile-by-Pile Tour (Round 11 T2 & T4)', () => {
  test('T2 & T4: sprayOrigin tracks handPos (< 0.6m), piles spray one-by-one within 2.5m, unvisited unchanged, screenshots captured', async ({ page }) => {
    await startToDecision(page)

    const vp = page.viewportSize()
    const vpTag = `${vp.width}x${vp.height}`

    await page.locator('[data-testid="choice-option-compost"]').click({ force: true })
    const confirmBtn = page.locator('[data-testid="confirm-choice-button"]')
    await confirmBtn.waitFor({ state: 'visible', timeout: 10000 })
    await confirmBtn.click({ force: true })

    let prevDone = []
    let expectedOrder = null
    const doneOrder = []
    let tookSprayShot = false
    let tookMidTourShot = false
    let sawActiveSprayCheck = false

    for (let i = 0; i < 140; i++) {
      const snap = await page.evaluate(() => ({
        tour: window.__wes_debug?.getPileTourState?.() || null,
        continueVisible: Boolean(document.querySelector('[data-testid="continue-to-report-button"]'))
      }))

      if (snap.tour?.piles?.length) {
        if (!expectedOrder) expectedOrder = snap.tour.piles.map((p) => p.id)

        const actingPile = snap.tour.piles.find((p) => p.status === 'acting')
        if (actingPile) {
          sawActiveSprayCheck = true
          const h = snap.tour.handPos
          const s = snap.tour.sprayOrigin
          const nozzleDist = Math.hypot(s[0] - h[0], s[1] - h[1], s[2] - h[2])
          expect(nozzleDist, `sprayOrigin must stay within 0.6m of handPos (got ${nozzleDist.toFixed(3)}m)`).toBeLessThan(0.6)

          const coords = PILE_COORDS[actingPile.id]
          const fPos = snap.tour.farmerPos
          const farmerDist = Math.hypot(coords[0] - fPos[0], coords[1] - fPos[1])
          expect(farmerDist, `Farmer must be within 2.5m while spraying ${actingPile.id} (got ${farmerDist.toFixed(2)}m)`).toBeLessThanOrEqual(2.5)

          if (!tookSprayShot && actingPile.id === expectedOrder[0]) {
            tookSprayShot = true
            await page.screenshot({ path: path.join('tests/screenshots', `${vpTag}-r11-compost-spray.png`) })
          }
        }

        // Verify unvisited piles remain unchanged (sprayProgress === 0)
        for (const p of snap.tour.piles) {
          if (p.status === 'waiting') {
            expect(p.sprayProgress, `Unvisited pile ${p.id} must have sprayProgress === 0`).toBe(0)
          }
        }

        const currentDone = snap.tour.piles.filter((p) => p.acted).map((p) => p.id)
        if (currentDone.length > prevDone.length) {
          const newlyDone = currentDone.filter((id) => !prevDone.includes(id))
          expect(newlyDone.length, 'Piles must be sprayed one at a time').toBeLessThanOrEqual(1)
          for (const id of newlyDone) doneOrder.push(id)
          prevDone = currentDone
        }

        if (!tookMidTourShot && currentDone.length >= 2 && currentDone.length <= 5) {
          tookMidTourShot = true
          await page.screenshot({ path: path.join('tests/screenshots', `${vpTag}-r11-compost-midtour.png`) })
        }
      }

      if (snap.continueVisible) break
      await page.waitForTimeout(250)
    }

    await page.locator('[data-testid="continue-to-report-button"]').waitFor({ state: 'visible', timeout: 15000 })
    expect(sawActiveSprayCheck, 'Must observe active spraying state').toBe(true)
    expect(doneOrder, 'Sprayed order must match nearest-neighbour order').toEqual(expectedOrder)
    expect(doneOrder.length, 'All 8 piles must be sprayed').toBe(8)
    expect(tookSprayShot, 'Spray screenshot must be captured').toBe(true)
    expect(tookMidTourShot, 'Mid compost tour screenshot must be captured').toBe(true)
  })

  test('T2 NEGATIVE CONTROL: freezeTourWalking=true leaves unvisited piles unchanged after 15s', async ({ page }) => {
    await startToDecision(page)
    await page.evaluate(() => {
      if (!window.__wes_debug) window.__wes_debug = {}
      window.__wes_debug.freezeTourWalking = true
    })

    await page.locator('[data-testid="choice-option-compost"]').click({ force: true })
    const confirmBtn = page.locator('[data-testid="confirm-choice-button"]')
    await confirmBtn.waitFor({ state: 'visible', timeout: 10000 })
    await confirmBtn.click({ force: true })

    await page.waitForTimeout(15000)
    const tour = await page.evaluate(() => window.__wes_debug?.getPileTourState?.() || null)
    expect(tour, 'Tour state must exist').toBeTruthy()
    const actedCount = tour.piles.filter((p) => p.acted).length
    expect(actedCount, `With freezeTourWalking=true, unvisited piles must remain unchanged (acted=${actedCount})`).toBe(0)
    for (const p of tour.piles) {
      expect(p.sprayProgress, `Pile ${p.id} must remain unchanged at sprayProgress=0`).toBe(0)
    }
  })
})
