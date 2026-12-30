import { expect, test } from '@playwright/test'

import { expectAccessible } from '../fixtures/expect-accessible'

const pageWith = (body: string): string =>
  `<html lang="en"><head><title>Test</title></head><body><main><h1>Test</h1>${body}</main></body></html>`

test.describe('expectAccessible', () => {
  test('expectAccessible throws naming button-name when a button has no accessible name', async ({
    page,
  }) => {
    await page.setContent(pageWith('<button></button>'))

    const message = await expectAccessible(page).then(
      () => '',
      (error: unknown) => (error instanceof Error ? error.message : ''),
    )

    const lines = message.split('\n').slice(1)
    expect(lines).toHaveLength(1)
    expect(lines[0]).toContain('button-name')
    expect(lines[0]).toContain('critical')
    expect(lines[0]).toContain('button')
  })

  test('expectAccessible passes when every button has an accessible name', async ({ page }) => {
    await page.setContent(pageWith('<button>Save</button>'))

    await expect(expectAccessible(page)).resolves.toBeUndefined()
  })

  test('expectAccessible passes when the only finding has moderate impact', async ({ page }) => {
    await page.setContent(
      '<html lang="en"><head><title>Test</title></head><body><h1>Test</h1></body></html>',
    )

    await expect(expectAccessible(page)).resolves.toBeUndefined()
  })
})
