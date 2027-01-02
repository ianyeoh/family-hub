import type { Page } from '@playwright/test'
import { expect, test } from '../fixtures/frozen-page'

const PASSWORD = 'correct horse battery'

async function waitForScreen(page: Page): Promise<void> {
  await page.getByRole('heading', { level: 1 }).waitFor()
  await page.evaluate(async () => document.fonts.ready)
}

async function fillCredentials(page: Page, username: string, password: string): Promise<void> {
  await page.getByLabel('Username').fill(username)
  await page.getByLabel('Password', { exact: true }).fill(password)
}

test.use({ serviceWorkers: 'block' })

test.describe('FH-41 U1 screenshots', () => {
  test.use({ isSignedIn: false })

  test('matches the approved sign-in baseline @screenshot', async ({ page }) => {
    await page.goto('/')
    await waitForScreen(page)

    await expect(page).toHaveScreenshot('u1-default.png', { fullPage: true })
  })

  test.describe('dark theme', () => {
    test.use({ colorScheme: 'dark' })

    test('matches the approved dark sign-in baseline @screenshot', async ({ page }) => {
      await page.goto('/')
      await waitForScreen(page)

      await expect(page).toHaveScreenshot('u1-default-dark.png', { fullPage: true })
    })
  })

  test('matches the approved wrong password baseline @screenshot', async ({ page }) => {
    await page.goto('/')
    await fillCredentials(page, 'ben', PASSWORD)
    await page.getByRole('button', { name: 'Sign in' }).click()
    await page.getByText('Wrong username or password').waitFor()

    await expect(page).toHaveScreenshot('u1-wrong.png', { fullPage: true })
  })

  test('matches the approved empty fields baseline @screenshot', async ({ page }) => {
    await page.goto('/')
    await waitForScreen(page)
    await page.getByRole('button', { name: 'Sign in' }).click()

    await expect(page).toHaveScreenshot('u1-empty.png', { fullPage: true })
  })

  test('matches the approved locked baseline @screenshot', async ({ page }) => {
    await page.goto('/')
    await fillCredentials(page, 'locked', PASSWORD)
    await page.getByRole('button', { name: 'Sign in' }).click()
    await page.getByText('Too many attempts').waitFor()

    await expect(page).toHaveScreenshot('u1-locked.png', { fullPage: true })
  })

  test('matches the approved new password baseline @screenshot', async ({ page }) => {
    await page.goto('/')
    await fillCredentials(page, 'temp', 'temporary-pass')
    await page.getByRole('button', { name: 'Sign in' }).click()
    await page.getByRole('heading', { name: 'Choose a new password' }).waitFor()

    await expect(page).toHaveScreenshot('u1-new-password.png', { fullPage: true })
  })

  test('matches the approved offline baseline @screenshot', async ({ page, context }) => {
    await page.goto('/')
    await waitForScreen(page)
    await page.getByLabel('Username').fill('ben')
    await context.setOffline(true)
    await page.getByText('You are offline').waitFor()

    await expect(page).toHaveScreenshot('u1-offline.png', { fullPage: true })
  })

  test('matches the approved signed out baseline @screenshot', async ({ page }) => {
    await page.goto('/signed-out')
    await waitForScreen(page)

    await expect(page).toHaveScreenshot('u1-signed-out.png', { fullPage: true })
  })

  test.describe('three providers', () => {
    test.use({ providers: ['google', 'apple', 'microsoft'] })

    test('matches the approved three providers baseline @screenshot', async ({ page }) => {
      await page.goto('/')
      await waitForScreen(page)

      await expect(page).toHaveScreenshot('u1-providers-three.png', { fullPage: true })
    })
  })

  test.describe('one provider', () => {
    test.use({ providers: ['google'] })

    test('matches the approved one provider baseline @screenshot', async ({ page }) => {
      await page.goto('/')
      await waitForScreen(page)

      await expect(page).toHaveScreenshot('u1-providers-google.png', { fullPage: true })
    })
  })
})

test.describe('FH-41 no household screenshots', () => {
  test.use({
    session: { userId: 'sub-mia', householdId: null, memberId: null, role: null, permissions: [] },
    createOutcome: 'forbidden',
  })

  test('matches the approved no household baseline @screenshot', async ({ page }) => {
    await page.goto('/')
    await page.getByLabel('Household name').fill('Test home')
    await page.getByLabel('Your name').fill('Ana')
    await page.getByRole('button', { name: 'Create household' }).click()
    await page.getByText('Signed in as mia').waitFor()

    await expect(page).toHaveScreenshot('u1-no-household.png', { fullPage: true })
  })
})
