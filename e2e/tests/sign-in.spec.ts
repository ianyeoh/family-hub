import type { Page } from '@playwright/test'
import { expect, test } from '../fixtures/app-test'
import { expectAccessible } from '../fixtures/expect-accessible'

const PASSWORD = 'correct horse battery'

async function fillCredentials(page: Page, username: string, password: string): Promise<void> {
  await page.getByLabel('Username').fill(username)
  await page.getByLabel('Password', { exact: true }).fill(password)
}

test.use({ serviceWorkers: 'block' })

test.describe('FH-41 sign-in', () => {
  test.use({ isSignedIn: false })

  test('signed out shows the sign-in screen and makes no household request', async ({
    page,
    backend,
  }) => {
    await page.goto('/')

    await expect(
      page.getByRole('heading', { level: 1, name: 'Sign in to Family Hub' }),
    ).toBeVisible()
    await expect(page.getByLabel('Username')).toBeVisible()
    await expect(page.getByRole('button', { name: 'Sign in' })).toBeVisible()
    expect(backend.requestedPaths).not.toContain('/api/household')
    expect(backend.requestedPaths).not.toContain('/api/docs')
    expect(backend.requestedPaths).not.toContain('/api/session')
  })

  test('signed out shows the sign-in screen on a deep route', async ({ page }) => {
    await page.goto('/settings')

    await expect(
      page.getByRole('heading', { level: 1, name: 'Sign in to Family Hub' }),
    ).toBeVisible()
  })

  test('a correct password reaches the app on the route first opened', async ({
    page,
    backend,
  }) => {
    await page.goto('/settings')
    await fillCredentials(page, 'Mia', PASSWORD)

    await page.getByRole('button', { name: 'Sign in' }).click()

    await expect(page.getByRole('heading', { level: 1, name: 'Settings' })).toBeVisible()
    expect(new URL(page.url()).pathname).toBe('/settings')
    expect(backend.cognitoTargets).toEqual(['InitiateAuth', 'RespondToAuthChallenge'])
    expect(backend.requestedPaths).toContain('/api/session')
  })

  test('the password is sent to no host', async ({ page }) => {
    const carriers: string[] = []
    page.on('request', (request) => {
      if ((request.postData() ?? '').includes(PASSWORD)) carriers.push(request.url())
    })
    await page.goto('/')
    await fillCredentials(page, 'mia', PASSWORD)

    await page.getByRole('button', { name: 'Sign in' }).click()
    await expect(page.getByRole('heading', { level: 1, name: 'Family Hub' })).toBeVisible()

    expect(carriers).toEqual([])
  })

  test('a wrong password shows the error, keeps the username and clears the password', async ({
    page,
  }) => {
    await page.goto('/')
    await fillCredentials(page, 'ben', 'not the password')

    await page.getByRole('button', { name: 'Sign in' }).click()

    await expect(page.getByText('Wrong username or password')).toBeVisible()
    await expect(page.getByLabel('Username')).toHaveValue('ben')
    await expect(page.getByLabel('Password', { exact: true })).toHaveValue('')
  })

  test('too many attempts shows the lockout text and keeps the button enabled', async ({
    page,
  }) => {
    await page.goto('/')
    await fillCredentials(page, 'locked', PASSWORD)

    await page.getByRole('button', { name: 'Sign in' }).click()

    await expect(page.getByText('Too many attempts')).toBeVisible()
    await expect(page.getByRole('button', { name: 'Sign in' })).toBeEnabled()
  })

  test('a temporary password leads to choosing a new one and then the app', async ({ page }) => {
    await page.goto('/')
    await fillCredentials(page, 'temp', 'temporary-pass')
    await page.getByRole('button', { name: 'Sign in' }).click()
    await expect(page.getByRole('heading', { name: 'Choose a new password' })).toBeVisible()

    await page.getByLabel('New password', { exact: true }).fill(PASSWORD)
    await page.getByLabel('Confirm new password').fill(PASSWORD)
    await page.getByRole('button', { name: 'Save password' }).click()

    await expect(page.getByRole('heading', { level: 1, name: 'Family Hub' })).toBeVisible()
  })

  test('offline disables the button and shows the banner', async ({ page, context }) => {
    await page.goto('/')
    await expect(
      page.getByRole('heading', { level: 1, name: 'Sign in to Family Hub' }),
    ).toBeVisible()

    await context.setOffline(true)

    await expect(page.getByText('You are offline')).toBeVisible()
    await expect(page.getByRole('button', { name: 'Sign in' })).toBeDisabled()
  })
})

test.describe('FH-41 sign-in providers', () => {
  test.use({ isSignedIn: false, providers: ['google', 'apple', 'microsoft'] })

  test('three providers stack in list order without clipping or overlap', async ({ page }) => {
    await page.goto('/')
    const buttons = page.getByRole('button', { name: /^Continue with/ })
    await expect(buttons).toHaveCount(3)

    const boxes = await buttons.evaluateAll((nodes) =>
      nodes.map((node) => {
        const { top, bottom, left, right } = node.getBoundingClientRect()
        return { top, bottom, left, right }
      }),
    )
    const viewport = page.viewportSize()
    for (const [index, box] of boxes.entries()) {
      expect(box.left).toBeGreaterThanOrEqual(0)
      expect(box.right).toBeLessThanOrEqual(viewport?.width ?? 0)
      expect(box.bottom).toBeLessThanOrEqual(viewport?.height ?? 0)
      if (index > 0) expect(box.top).toBeGreaterThanOrEqual(boxes[index - 1]?.bottom ?? 0)
    }
    await expect(buttons).toHaveText([
      'Continue with Google',
      'Continue with Apple',
      'Continue with Microsoft',
    ])
  })
})

test.describe('FH-41 session', () => {
  test('a stored refresh token signs in again with no prompt', async ({ page }) => {
    await page.goto('/')

    await expect(page.getByRole('heading', { level: 1, name: 'Family Hub' })).toBeVisible()
  })

  test('a revoked refresh token shows the session ended notice', async ({ page, backend }) => {
    backend.setRefreshOutcome('revoked')

    await page.goto('/')

    await expect(page.getByText('Your session ended')).toBeVisible()
    await expect(
      page.getByRole('heading', { level: 1, name: 'Sign in to Family Hub' }),
    ).toBeVisible()
  })
})

test.describe('FH-41 sign-out', () => {
  test('sign out revokes the token once, empties the tokens and the database, and shows the page', async ({
    page,
    backend,
  }) => {
    await page.goto('/settings')
    await expect(page.getByRole('heading', { level: 1, name: 'Settings' })).toBeVisible()
    await page.evaluate(
      () =>
        new Promise<void>((resolve) => {
          const request = indexedDB.open('family-hub')
          request.onsuccess = (): void => {
            request.result.close()
            resolve()
          }
        }),
    )

    await page.getByRole('button', { name: 'Sign out' }).click()

    await expect(page.getByRole('heading', { name: 'You are signed out' })).toBeVisible()
    expect(backend.cognitoTargets.filter((target) => target === 'RevokeToken')).toHaveLength(1)
    const left = await page.evaluate(async () => ({
      keys: Object.keys(localStorage).filter((key) =>
        key.startsWith('CognitoIdentityServiceProvider'),
      ),
      databases: (await indexedDB.databases()).map((database) => database.name),
    }))
    expect(left.keys).toEqual([])
    expect(left.databases).not.toContain('family-hub')
  })

  test('a reload after sign-out shows the sign-in screen', async ({ page }) => {
    await page.goto('/settings')
    await page.getByRole('button', { name: 'Sign out' }).click()
    await expect(page.getByRole('heading', { name: 'You are signed out' })).toBeVisible()
    await page.evaluate(() => {
      sessionStorage.setItem('e2e.signed-out', '1')
    })

    await page.goto('/')

    await expect(
      page.getByRole('heading', { level: 1, name: 'Sign in to Family Hub' }),
    ).toBeVisible()
  })

  test('Sign in again from the signed out page shows the sign-in screen', async ({ page }) => {
    await page.goto('/settings')
    await page.getByRole('button', { name: 'Sign out' }).click()
    await page.evaluate(() => {
      sessionStorage.setItem('e2e.signed-out', '1')
    })

    await page.getByRole('button', { name: 'Sign in again' }).click()

    await expect(
      page.getByRole('heading', { level: 1, name: 'Sign in to Family Hub' }),
    ).toBeVisible()
  })
})

test.describe('FH-41 no household', () => {
  test.use({
    session: { userId: 'sub-mia', householdId: null, memberId: null, role: null, permissions: [] },
  })

  test('a login with no household shows the username and Sign out', async ({ page }) => {
    await page.goto('/')

    await expect(page.getByText('Signed in as mia')).toBeVisible()
    await expect(page.getByRole('button', { name: 'Sign out' })).toBeVisible()
  })
})

test.describe('FH-41 accessibility @axe', () => {
  test.use({ isSignedIn: false, providers: ['google', 'apple', 'microsoft'] })

  test('the sign-in screen has no serious accessibility violation @axe', async ({ page }) => {
    await page.goto('/')
    await page.getByRole('heading', { level: 1 }).waitFor()

    await expectAccessible(page)
  })

  test('the signed out page has no serious accessibility violation @axe', async ({ page }) => {
    await page.goto('/signed-out')
    await page.getByRole('heading', { level: 1 }).waitFor()

    await expectAccessible(page)
  })
})
