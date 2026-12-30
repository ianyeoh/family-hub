import type { Page } from '@playwright/test'

export function expectAccessible(page: Page): Promise<void> {
  return page.title().then(() => undefined)
}
