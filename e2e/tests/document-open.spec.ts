import { expect, test } from '@playwright/test'

const DEV_SERVER = 'http://127.0.0.1:5174'
const ITEM_COUNT = 500
const OPEN_LIMIT_MILLIS = 2000

const RUN_SCRIPT = `
import { openStoredList } from '/src/testing/open-stored-list.ts'
const result = await openStoredList(${String(ITEM_COUNT)})
document.body.dataset.openItems = String(result.items)
document.body.dataset.openMillis = String(result.millis)
`

test.describe('document open', () => {
  test('opens a stored list of 500 items in under 2 seconds', async ({ page }) => {
    await page.goto(DEV_SERVER)

    await page.addScriptTag({ type: 'module', content: RUN_SCRIPT })
    await page.waitForSelector('body[data-open-millis]')

    const items = Number(await page.locator('body').getAttribute('data-open-items'))
    const millis = Number(await page.locator('body').getAttribute('data-open-millis'))
    test.info().annotations.push({
      type: 'open time',
      description: `${millis.toFixed(1)} ms for ${String(items)} items`,
    })
    expect(items).toBe(ITEM_COUNT)
    expect(millis).toBeLessThan(OPEN_LIMIT_MILLIS)
  })
})
