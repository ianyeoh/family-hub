import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

const componentsDir = join(import.meta.dirname, '../components')
const sourceFiles = readdirSync(componentsDir).filter((name) => !/\.test\.tsx?$/.test(name))
const ROUND_BY_PERCENT =
  /rounded-\[[\d.]+%\]|rounded-\(--radius-round\)|radius-round|border-?[rR]adius:\s*['"]?[\d.]+%/
const PILL_CLASS = 'rounded-(--radius-pill)'
const NON_SQUARE_ROUNDED = ['member-badge.tsx', 'error-state.tsx']

describe('pill radius in components', () => {
  it.each(sourceFiles)('does not round %s by percentage', (name) => {
    const source = readFileSync(join(componentsDir, name), 'utf8')

    expect(source).not.toMatch(ROUND_BY_PERCENT)
  })

  it.each(sourceFiles)('does not use rounded-full in %s', (name) => {
    const source = readFileSync(join(componentsDir, name), 'utf8')

    expect(source).not.toMatch(/\brounded-full\b/)
  })

  it.each(NON_SQUARE_ROUNDED)('rounds %s with the pill token', (name) => {
    const source = readFileSync(join(componentsDir, name), 'utf8')

    expect(source).toContain(PILL_CLASS)
  })
})
