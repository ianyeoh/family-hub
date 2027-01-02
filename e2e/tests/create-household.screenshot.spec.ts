import type { Page } from '@playwright/test'
import { expect, test } from '../fixtures/frozen-page'

test.use({
  serviceWorkers: 'block',
  timezoneId: 'Australia/Sydney',
  session: { userId: 'sub-mia', householdId: null, memberId: null, role: null, permissions: [] },
})

async function open(page: Page): Promise<void> {
  await page.goto('/')
  await page.getByRole('heading', { level: 1, name: 'Create household' }).waitFor()
  await page.evaluate(async () => document.fonts.ready)
}

async function fill(page: Page): Promise<void> {
  await page.getByLabel('Household name').fill('Smith home')
  await page.getByLabel('Your name').fill('Ana')
}

async function adjust(page: Page): Promise<void> {
  await page.getByLabel('Hex').fill('#f2d94e')
  await page.getByLabel('Hex').blur()
  await page.getByText('Adjusted from #f2d94e for contrast.').waitFor()
}

test.describe('FH-43 U2 screenshots', () => {
  test('default @screenshot', async ({ page }) => {
    await open(page)
    await expect(page).toHaveScreenshot('u2-default.png', { fullPage: true })
  })

  test('filled @screenshot', async ({ page }) => {
    await open(page)
    await fill(page)
    await expect(page).toHaveScreenshot('u2-filled.png', { fullPage: true })
  })

  test('adjusted colour @screenshot', async ({ page }) => {
    await open(page)
    await fill(page)
    await adjust(page)
    await expect(page).toHaveScreenshot('u2-adjusted.png', { fullPage: true })
  })

  test('errors @screenshot', async ({ page }) => {
    await open(page)
    await page.getByRole('button', { name: 'Create household' }).click()
    await page.getByText('Enter 1 to 40 characters.').waitFor()
    await expect(page).toHaveScreenshot('u2-errors.png', { fullPage: true })
  })

  test.describe('dark theme', () => {
    test.use({ colorScheme: 'dark' })

    test('default dark @screenshot', async ({ page }) => {
      await open(page)
      await expect(page).toHaveScreenshot('u2-default-dark.png', { fullPage: true })
    })

    test('adjusted colour dark @screenshot', async ({ page }) => {
      await open(page)
      await fill(page)
      await adjust(page)
      await expect(page).toHaveScreenshot('u2-adjusted-dark.png', { fullPage: true })
    })
  })

  test.describe('request fails', () => {
    test.use({ createOutcome: 'failed' })

    test('failed @screenshot', async ({ page }) => {
      await open(page)
      await fill(page)
      await page.getByRole('button', { name: 'Create household' }).click()
      await page.getByText('Could not create the household').waitFor()
      await expect(page).toHaveScreenshot('u2-failed.png', { fullPage: true })
    })
  })

  test.describe('request pending', () => {
    test.use({ createOutcome: 'hang' })

    test('creating @screenshot', async ({ page }) => {
      await open(page)
      await fill(page)
      await page.getByRole('button', { name: 'Create household' }).click()
      await page.locator('[data-slot="spinner"]').waitFor()
      await expect(page).toHaveScreenshot('u2-creating.png', { fullPage: true })
    })
  })

  test('offline @screenshot', async ({ page, context }) => {
    await open(page)
    await fill(page)
    await context.setOffline(true)
    await page.getByText('You are offline.').waitFor()
    await expect(page).toHaveScreenshot('u2-offline.png', { fullPage: true })
  })

  test('home with one member @screenshot', async ({ page }) => {
    await open(page)
    await fill(page)
    await page.getByRole('button', { name: 'Create household' }).click()
    await page.getByRole('heading', { level: 1, name: 'Smith home' }).waitFor()
    await expect(page).toHaveScreenshot('u2-home-one-member.png', { fullPage: true })
  })
})
