import { expect, test } from '../fixtures/frozen-page'

test.describe('F20 home screenshot', () => {
  test('matches the approved home baseline @screenshot', async ({ page }) => {
    await page.goto('/')
    await page.getByRole('heading', { level: 1 }).waitFor()

    await expect(page).toHaveScreenshot('home.png', { fullPage: true })
  })
})
