import { test as base } from '@playwright/test'

const FROZEN_TIME = new Date('2026-01-05T09:00:00.000Z')

export const test = base.extend({
  page: async ({ page }, use) => {
    await page.clock.setFixedTime(FROZEN_TIME)
    await use(page)
  },
})

export { expect } from '@playwright/test'
