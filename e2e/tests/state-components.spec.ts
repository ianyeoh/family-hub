import { expect, test } from '@playwright/test'
import { expectAccessible } from '../fixtures/expect-accessible'

const GALLERY_URL = 'http://127.0.0.1:5174/__states'
const TABLET_WIDTH = 1180
const MIN_TARGET = 44
const MIN_TARGET_TABLET = 56

test.describe('FH-23 state components', () => {
  for (const colorScheme of ['light', 'dark'] as const) {
    test.describe(`${colorScheme} theme`, () => {
      test.use({ colorScheme })

      test('has no serious accessibility violation', async ({ page }) => {
        await page.goto(GALLERY_URL)
        await page.getByRole('alert').waitFor()

        await expectAccessible(page)
      })

      test('sizes every button to the touch target', async ({ page }) => {
        await page.goto(GALLERY_URL)
        await page.getByRole('alert').waitFor()
        const width = page.viewportSize()?.width ?? 0
        const minimum = width === TABLET_WIDTH ? MIN_TARGET_TABLET : MIN_TARGET
        const buttons = await page.getByRole('button').all()

        expect(buttons.length).toBeGreaterThan(0)
        for (const button of buttons) {
          const box = await button.boundingBox()
          expect(box?.width).toBeGreaterThanOrEqual(minimum)
          expect(box?.height).toBeGreaterThanOrEqual(minimum)
        }
      })
    })
  }
})
