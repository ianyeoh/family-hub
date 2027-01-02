import type { Page } from '@playwright/test'
import { expect, test } from '../fixtures/app-test'

interface Problem {
  kind: 'console' | 'pageerror' | 'requestfailed' | 'status'
  detail: string
}

function collectProblems(page: Page): Problem[] {
  const problems: Problem[] = []
  page.on('console', (message) => {
    if (message.type() === 'error' || message.type() === 'warning') {
      problems.push({ kind: 'console', detail: `${message.type()}: ${message.text()}` })
    }
  })
  page.on('pageerror', (error) => problems.push({ kind: 'pageerror', detail: error.message }))
  page.on('requestfailed', (request) =>
    problems.push({ kind: 'requestfailed', detail: request.url() }),
  )
  page.on('response', (response) => {
    if (response.status() >= 400) {
      problems.push({ kind: 'status', detail: `${String(response.status())} ${response.url()}` })
    }
  })
  return problems
}

test.describe('built bundle smoke', () => {
  test('built bundle renders the shell with no console errors, page errors or failed requests', async ({
    page,
  }) => {
    const problems = collectProblems(page)

    await page.goto('/')
    await expect(page.getByRole('heading', { level: 1, name: 'Smith home' })).toBeVisible()
    await expect(page.getByRole('navigation')).toBeVisible()
    await page.evaluate(async () => navigator.serviceWorker.ready)

    expect(problems).toEqual([])
  })

  test('built bundle applies the design tokens and the navigation layout from the built stylesheet', async ({
    page,
  }) => {
    await page.goto('/')
    await expect(page.getByRole('heading', { level: 1, name: 'Smith home' })).toBeVisible()

    const styles = await page.evaluate(() => ({
      ink: getComputedStyle(document.documentElement).getPropertyValue('--ink').trim(),
      navDisplay: getComputedStyle(document.querySelector('nav') ?? document.body).display,
    }))

    expect(styles.ink).not.toBe('')
    expect(styles.navDisplay).toBe('flex')
  })

  test('built bundle routes to the home screen after a client-side navigation', async ({
    page,
  }) => {
    const problems = collectProblems(page)
    await page.goto('/')

    await page.getByRole('link', { name: /today/i }).click()

    await expect(page).toHaveURL('/')
    await expect(page.getByRole('heading', { level: 1, name: 'Smith home' })).toBeVisible()
    expect(problems).toEqual([])
  })
})
