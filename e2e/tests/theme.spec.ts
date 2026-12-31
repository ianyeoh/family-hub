import { expect, test, type Page } from '@playwright/test'
import { DARK_BACKGROUND, LIGHT_BACKGROUND } from '../fixtures/token-background'

async function bodyBackground(page: Page): Promise<string> {
  await page.goto('/', { waitUntil: 'domcontentloaded' })
  return page.evaluate(() => getComputedStyle(document.body).backgroundColor)
}

test.describe('FH-21 theme', () => {
  test('light and dark backgrounds differ in the token file', () => {
    expect(DARK_BACKGROUND).not.toBe(LIGHT_BACKGROUND)
  })

  test.describe('device in dark mode with nothing stored', () => {
    test.use({ colorScheme: 'dark' })

    test('body uses the dark background', async ({ page }) => {
      expect(await bodyBackground(page)).toBe(DARK_BACKGROUND)
    })

    test('body uses the light background when light is stored', async ({ page }) => {
      await page.addInitScript(() => {
        localStorage.setItem('fh.theme', 'light')
      })

      expect(await bodyBackground(page)).toBe(LIGHT_BACKGROUND)
    })

    test('stored light survives a reload with no flash of dark', async ({ page }) => {
      await page.addInitScript(() => {
        localStorage.setItem('fh.theme', 'light')
      })
      await page.goto('/')
      await page.reload({ waitUntil: 'domcontentloaded' })

      const background = await page.evaluate(() => getComputedStyle(document.body).backgroundColor)
      expect(background).toBe(LIGHT_BACKGROUND)
    })
  })

  test.describe('device in light mode', () => {
    test.use({ colorScheme: 'light' })

    test('body uses the dark background when dark is stored', async ({ page }) => {
      await page.addInitScript(() => {
        localStorage.setItem('fh.theme', 'dark')
      })

      expect(await bodyBackground(page)).toBe(DARK_BACKGROUND)
    })
  })
})
