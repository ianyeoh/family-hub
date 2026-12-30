import { expect, test } from '@playwright/test'

const PROJECTS: Record<string, { width: number; height: number; isCoarsePointer: boolean }> = {
  desktop: { width: 1280, height: 800, isCoarsePointer: false },
  phone: { width: 390, height: 844, isCoarsePointer: true },
  'tablet-landscape': { width: 1180, height: 820, isCoarsePointer: true },
}

test('opens a blank page at the project viewport size and pointer type', async ({
  page,
}, testInfo) => {
  const expected = PROJECTS[testInfo.project.name]
  await page.goto('data:text/html,<title>ok</title>')

  await expect(page).toHaveTitle('ok')
  expect(page.viewportSize()).toEqual({ width: expected?.width, height: expected?.height })
  const isCoarse = await page.evaluate(() => matchMedia('(pointer: coarse)').matches)
  expect(isCoarse).toBe(expected?.isCoarsePointer)
})
