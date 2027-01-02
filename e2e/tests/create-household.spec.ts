import { expectAccessible } from '../fixtures/expect-accessible'
import { expect, test } from '../fixtures/app-test'
import type { FakeSession } from '../fixtures/fake-backend'

const NO_HOUSEHOLD: FakeSession = {
  userId: 'sub-mia',
  householdId: null,
  memberId: null,
  role: null,
  permissions: [],
}

test.use({ serviceWorkers: 'block', session: NO_HOUSEHOLD })

test.describe('FH-43 create household', () => {
  test('shows U2 with its fields and the starting colour', async ({ page }) => {
    await page.goto('/')

    await expect(page.getByRole('heading', { level: 1, name: 'Create household' })).toBeVisible()
    await expect(page.getByLabel('Household name')).toHaveAttribute('placeholder', 'Smith home')
    await expect(page.getByLabel('Your name')).toHaveValue('')
    await expect(page.getByLabel('Hex')).toHaveValue('#2967bd')
    await expect(page.getByLabel('Time zone')).toBeVisible()
  })

  test('creates Test home and shows the home with one member', async ({ page, backend }) => {
    await page.goto('/')
    await page.getByLabel('Household name').fill('Test home')
    await page.getByLabel('Your name').fill('Ana')
    await page.getByRole('button', { name: 'Create household' }).click()

    await expect(page.getByRole('heading', { level: 1, name: 'Test home' })).toBeVisible()
    await expect(page.getByText('Admin, you')).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Add people' })).toBeVisible()
    expect(backend.createRequests).toHaveLength(1)
  })

  test('opens the existing household on a second visit', async ({ page, backend }) => {
    await page.goto('/')
    await page.getByLabel('Household name').fill('Test home')
    await page.getByLabel('Your name').fill('Ana')
    await page.getByRole('button', { name: 'Create household' }).click()
    await expect(page.getByRole('heading', { level: 1, name: 'Test home' })).toBeVisible()

    await page.goto('/')

    await expect(page.getByRole('heading', { level: 1, name: 'Test home' })).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Create household' })).toHaveCount(0)
    expect(backend.createRequests).toHaveLength(1)
  })

  test('puts the primary button where the layout says', async ({ page }, testInfo) => {
    await page.goto('/')
    const form = page.locator('form.auth-form')
    const button = page.getByRole('button', { name: 'Create household' })
    await expect(button).toBeVisible()

    const formBox = await form.boundingBox()
    const buttonBox = await button.boundingBox()
    if (formBox === null || buttonBox === null) throw new Error('missing box')
    if (testInfo.project.name === 'phone') {
      expect(Math.round(buttonBox.width)).toBe(Math.round(formBox.width))
    } else {
      expect(Math.round(buttonBox.x + buttonBox.width)).toBe(Math.round(formBox.x + formBox.width))
    }
    expect(buttonBox.y).toBeGreaterThan(formBox.y + formBox.height / 2)
  })

  test('has no sideways scroll at 320 px', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 800 })
    await page.goto('/')
    await expect(page.getByRole('heading', { level: 1, name: 'Create household' })).toBeVisible()

    const fits = await page.evaluate(
      () => document.documentElement.scrollWidth <= document.documentElement.clientWidth,
    )
    expect(fits).toBe(true)
  })

  test('shows validation errors and sends nothing', async ({ page, backend }) => {
    await page.goto('/')
    await page.getByRole('button', { name: 'Create household' }).click()

    await expect(page.getByText('Enter 1 to 40 characters.')).toBeVisible()
    await expect(page.getByText('Enter 1 to 30 characters.')).toBeVisible()
    expect(backend.createRequests).toHaveLength(0)
  })

  test('U2 has no serious accessibility violation @axe', async ({ page }) => {
    await page.goto('/')
    await expect(page.getByRole('heading', { level: 1, name: 'Create household' })).toBeVisible()

    await expectAccessible(page)
  })

  test('the home with one member has no serious accessibility violation @axe', async ({ page }) => {
    await page.goto('/')
    await page.getByLabel('Household name').fill('Test home')
    await page.getByLabel('Your name').fill('Ana')
    await page.getByRole('button', { name: 'Create household' }).click()
    await expect(page.getByRole('heading', { level: 1, name: 'Test home' })).toBeVisible()

    await expectAccessible(page)
  })
})

test.describe('FH-43 create household failure', () => {
  test.use({ createOutcome: 'failed' })

  test('keeps the input and shows the error', async ({ page }) => {
    await page.goto('/')
    await page.getByLabel('Household name').fill('Test home')
    await page.getByLabel('Your name').fill('Ana')
    await page.getByRole('button', { name: 'Create household' }).click()

    await expect(page.getByText('Could not create the household')).toBeVisible()
    await expect(page.getByLabel('Household name')).toHaveValue('Test home')
  })
})

test.describe('FH-43 create household without an invite', () => {
  test.use({ createOutcome: 'forbidden' })

  test('shows the invite screen with Sign out', async ({ page }) => {
    await page.goto('/')
    await page.getByLabel('Household name').fill('Test home')
    await page.getByLabel('Your name').fill('Ana')
    await page.getByRole('button', { name: 'Create household' }).click()

    await expect(page.getByText('Signed in as mia')).toBeVisible()
    await expect(page.getByRole('button', { name: 'Sign out' })).toBeVisible()
  })
})
