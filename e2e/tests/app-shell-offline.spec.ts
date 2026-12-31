import { expect, test } from '../fixtures/app-test'

test.describe('app shell offline', () => {
  test('app shell activates a service worker for scope root after load', async ({ page }) => {
    await page.goto('/')

    const scope = await page.evaluate(async () => (await navigator.serviceWorker.ready).scope)
    expect(new URL(scope).pathname).toBe('/')
  })

  test('app shell shows the heading after reload while offline', async ({ page, context }) => {
    await page.goto('/')
    await page.evaluate(async () => navigator.serviceWorker.ready)
    await page.reload()
    await context.setOffline(true)

    await page.reload()

    await expect(page.getByRole('heading', { level: 1, name: 'Family Hub' })).toBeVisible()
  })

  test('app shell sends api health to the network and never stores it in a cache', async ({
    page,
  }) => {
    const requested: string[] = []
    await page.route('**/api/health', async (route) => {
      requested.push(route.request().url())
      await route.fulfill({ status: 200, contentType: 'application/json', body: '{"ok":true}' })
    })
    await page.goto('/')
    await page.evaluate(async () => navigator.serviceWorker.ready)

    await page.evaluate(async () => fetch('/api/health'))
    await page.evaluate(async () => fetch('/api/health'))

    expect(requested).toHaveLength(2)
    const cached = await page.evaluate(async () => {
      const urls: string[] = []
      for (const name of await caches.keys()) {
        const cache = await caches.open(name)
        for (const request of await cache.keys()) urls.push(request.url)
      }
      return urls.filter((url) => url.includes('/api/health'))
    })
    expect(cached).toEqual([])
  })
})
