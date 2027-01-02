import { expect, test } from '@playwright/test'
import { memberChipSheet, memberColourNames, THEMES } from '../fixtures/member-chip-sheet'

const PRESET_COUNT = 8

test.describe('FH-262 member colour chips at 14 px', () => {
  for (const theme of THEMES) {
    test(`shows every preset chip side by side in ${theme} theme`, async ({ page }, testInfo) => {
      await page.setContent(memberChipSheet(theme))
      const chips = page.locator('[data-chip]')

      await expect(chips).toHaveCount(PRESET_COUNT)
      const fontSizes = await chips.evaluateAll((nodes) =>
        nodes.map((node) => getComputedStyle(node).fontSize),
      )
      const backgrounds = await page
        .locator('[data-chip] > span:nth-child(2)')
        .evaluateAll((nodes) => nodes.map((node) => getComputedStyle(node).backgroundColor))
      expect(fontSizes).toEqual(Array<string>(PRESET_COUNT).fill('14px'))
      expect(new Set(backgrounds).size).toBe(PRESET_COUNT)
      expect(memberColourNames()).toHaveLength(PRESET_COUNT)

      const path = testInfo.outputPath(`member-chips-${theme}.png`)
      await page.locator('ul').screenshot({ path })
      await testInfo.attach(`member-chips-${theme}`, { path, contentType: 'image/png' })
    })
  }
})
