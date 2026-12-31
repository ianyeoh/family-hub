import AxeBuilder from '@axe-core/playwright'
import type { Page } from '@playwright/test'

type Violation = Awaited<ReturnType<AxeBuilder['analyze']>>['violations'][number]

const WCAG_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']
const BLOCKING_IMPACTS = ['serious', 'critical']

const isBlocking = (violation: Violation): boolean =>
  violation.impact !== undefined &&
  violation.impact !== null &&
  BLOCKING_IMPACTS.includes(violation.impact)

const describeViolation = (violation: Violation): string =>
  `${violation.id} (${String(violation.impact)}): ${violation.nodes[0]?.target.join(' ') ?? 'no node'}`

export async function expectAccessible(page: Page): Promise<void> {
  const { violations } = await new AxeBuilder({ page }).withTags(WCAG_TAGS).analyze()
  const blocking = violations.filter(isBlocking)
  if (blocking.length === 0) return
  throw new Error(['Accessibility violations:', ...blocking.map(describeViolation)].join('\n'))
}
