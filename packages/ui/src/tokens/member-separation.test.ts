import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { MEMBER_COLOURS } from '../theme/member-colours'
import { colourDistance, type Vision } from './colour-distance'
import { parseTokenScopes } from './token-scopes'

const scopes = parseTokenScopes(readFileSync(join(import.meta.dirname, 'tokens.css'), 'utf8'))
const NORMAL_MIN_DISTANCE = 12
const DEFICIENT_MIN_DISTANCE = 8
const THEMES = ['light', 'dark'] as const
const VISIONS: readonly Vision[] = ['normal', 'protan', 'deutan', 'tritan']
const NAMES = MEMBER_COLOURS.map(({ name }) => name)
const PAIRS = NAMES.flatMap((first, index) =>
  NAMES.slice(index + 1).map((second) => ({ first, second })),
)
const CASES = THEMES.flatMap((theme) =>
  VISIONS.flatMap((vision) => PAIRS.map((pair) => ({ theme, vision, ...pair }))),
)

function base(theme: 'light' | 'dark', name: string): string {
  const value = scopes[theme === 'dark' ? 'dark' : 'base'][`--member-${name}`]
  if (value === undefined) throw new Error(`missing token --member-${name}`)
  return value
}

describe('FH-262 member colour separation', () => {
  it.each(CASES)(
    'keeps $first and $second apart in $theme for $vision vision',
    ({ theme, vision, first, second }) => {
      const minimum = vision === 'normal' ? NORMAL_MIN_DISTANCE : DEFICIENT_MIN_DISTANCE

      expect(
        colourDistance(base(theme, first), base(theme, second), vision),
      ).toBeGreaterThanOrEqual(minimum)
    },
  )
})
