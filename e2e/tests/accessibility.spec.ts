import { expect, test } from '../fixtures/app-test'

import { expectAccessible } from '../fixtures/expect-accessible'

test.describe('F0 accessibility', () => {
  test('home route has no serious or critical accessibility violations @axe', async ({ page }) => {
    await page.goto('/')
    await expect(page.locator('h1')).toBeVisible()

    await expectAccessible(page)
  })
})
