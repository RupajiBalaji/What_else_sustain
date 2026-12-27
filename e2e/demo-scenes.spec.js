import {test, expect} from '@playwright/test'

for (const language of ['en', 'hi', 'te']) {
  test('scene picker seeks and pauses in ' + language, async ({page}, info) => {
    test.setTimeout(75000)
    await page.setViewportSize({width: 320, height: 568})
    await page.route('**/api/**', route => route.fulfill({status:503,json:{}}))
    await page.addInitScript(lang => {
      localStorage.setItem('wes_language', lang)
      localStorage.setItem('wes_3d_quality', 'low')
    }, language)
    await page.goto('/demo?demo=1')
    await expect(page.getByTestId('demo-pause')).toBeEnabled({timeout:30000})
    const scenes = page.getByTestId('demo-scenes')
    await expect(scenes.locator('option')).toHaveCount(7)
    await expect(scenes).toHaveAccessibleName({en:'Jump to scene', hi:'दृश्य चुनें', te:'సన్నివేశాన్ని ఎంచుకోండి'}[language])
    for (const [value, seconds] of [['5',38],['3',22],['6',52]]) {
      await scenes.selectOption(value)
      await page.waitForTimeout(650)
      await expect(page.getByTestId('demo-time')).toHaveText(seconds + 's / 60s')
      const panel = page.getByTestId('demo-mode-pill')
      expect(await panel.evaluate(el => el.scrollWidth <= el.clientWidth + 1)).toBe(true)
      await expect(page.getByTestId('demo-play')).toBeInViewport({ratio:.99})
      if (value === '5') await page.screenshot({path:info.outputPath(language+'.png'), scale:'css'})
    }
    await page.setViewportSize({width: 740, height: 360})
    await expect(page.getByTestId('demo-play')).toBeInViewport({ratio:.99})
    await page.getByTestId('demo-pause').click()
    await expect(page.getByTestId('demo-time')).toHaveText('53s / 60s')
  })
}
