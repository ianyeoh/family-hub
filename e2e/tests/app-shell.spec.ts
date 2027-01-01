import { expect, test } from '../fixtures/app-test'

const WIDTHS = [320, 390, 768, 1024, 1280]

test.describe('app shell', () => {
  for (const width of WIDTHS) {
    test(`app shell has no horizontal scroll at ${String(width)} px wide`, async ({ page }) => {
      await page.setViewportSize({ width, height: 800 })
      await page.goto('/')
      await expect(page.getByRole('heading', { level: 1, name: 'Family Hub' })).toBeVisible()

      const fits = await page.evaluate(
        () => document.documentElement.scrollWidth <= document.documentElement.clientWidth,
      )
      expect(fits).toBe(true)
    })
  }

  test('app shell serves a standalone manifest named Family Hub', async ({ request }) => {
    const response = await request.get('/manifest.webmanifest')

    expect(response.ok()).toBe(true)
    const manifest: unknown = await response.json()
    expect(manifest).toMatchObject({ display: 'standalone', name: 'Family Hub' })
  })
})
