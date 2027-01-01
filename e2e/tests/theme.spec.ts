import type { Page } from '@playwright/test'
import { expect, test } from '../fixtures/app-test'
import { DARK_BACKGROUND, LIGHT_BACKGROUND } from '../fixtures/token-background'

async function bodyBackground(page: Page): Promise<string> {
  await page.goto('/', { waitUntil: 'domcontentloaded' })
  return page.evaluate(() => getComputedStyle(document.body).backgroundColor)
}

const ENTRY_BUNDLE = /\/assets\/index-.*\.js$/
const TRANSPARENT = 'rgba(0, 0, 0, 0)'

type PageState = { theme: string | null; background: string }

async function stateBeforeAppScript(page: Page): Promise<PageState | undefined> {
  let captured: PageState | undefined
  await page.route(ENTRY_BUNDLE, async (route) => {
    await page.waitForFunction(
      (transparent) =>
        document.readyState !== 'loading' &&
        getComputedStyle(document.body).backgroundColor !== transparent,
      TRANSPARENT,
    )
    captured = await page.evaluate(() => ({
      theme: document.documentElement.getAttribute('data-theme'),
      background: getComputedStyle(document.body).backgroundColor,
    }))
    await route.continue()
  })
  await page.goto('/', { waitUntil: 'load' })
  await page.unrouteAll({ behavior: 'ignoreErrors' })
  return captured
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

    test('shows light before the app script runs when light is stored', async ({ page }) => {
      await page.addInitScript(() => {
        localStorage.setItem('fh.theme', 'light')
      })

      const beforeScript = await stateBeforeAppScript(page)

      expect(beforeScript).toEqual({ theme: 'light', background: LIGHT_BACKGROUND })
    })
  })

  test.describe('device in light mode', () => {
    test.use({ colorScheme: 'light' })

    test('shows dark before the app script runs when dark is stored', async ({ page }) => {
      await page.addInitScript(() => {
        localStorage.setItem('fh.theme', 'dark')
      })

      const beforeScript = await stateBeforeAppScript(page)

      expect(beforeScript).toEqual({ theme: 'dark', background: DARK_BACKGROUND })
    })

    test('body uses the dark background when dark is stored', async ({ page }) => {
      await page.addInitScript(() => {
        localStorage.setItem('fh.theme', 'dark')
      })

      expect(await bodyBackground(page)).toBe(DARK_BACKGROUND)
    })
  })
})
