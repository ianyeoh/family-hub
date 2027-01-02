import { expect, test } from '../fixtures/app-test'

const REM_PX = 16
const PHONE_EDGE_PX = 16
const CARD_WIDTH_REM: Record<string, number> = {
  desktop: 30,
  'tablet-landscape': 36,
}

test.use({ serviceWorkers: 'block', isSignedIn: false })

test.describe('FH-43 card width', () => {
  test('sizes the card as layout.md says for the screen size', async ({ page }, testInfo) => {
    await page.goto('/')
    const card = page.locator('.auth-card')
    await expect(card).toBeVisible()

    const box = await card.boundingBox()
    const viewport = page.viewportSize()
    if (box === null || viewport === null) throw new Error('missing box')
    const rem = CARD_WIDTH_REM[testInfo.project.name]
    const expected = rem === undefined ? viewport.width - 2 * PHONE_EDGE_PX : rem * REM_PX
    expect(Math.round(box.width)).toBe(expected)
  })
})
