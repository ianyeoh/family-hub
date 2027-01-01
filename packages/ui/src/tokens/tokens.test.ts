import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { contrastRatio } from './contrast-ratio'
import { parseTokenScopes } from './token-scopes'

const tokensCss = readFileSync(join(import.meta.dirname, 'tokens.css'), 'utf8')
const designCss = readFileSync(
  join(import.meta.dirname, '../../../../docs/design/tokens.css'),
  'utf8',
)
const scopes = parseTokenScopes(tokensCss)

const KEY_TEXT_MIN_RATIO = 7
const BODY_TEXT_MIN_RATIO = 4.5
const ALLOWED_SPACES = ['4px', '8px', '12px', '16px', '24px', '32px']

function valueIn(theme: 'light' | 'dark', name: string): string {
  const value = theme === 'dark' ? (scopes.dark[name] ?? scopes.base[name]) : scopes.base[name]
  if (value === undefined) throw new Error(`missing token ${name}`)
  return value
}

function ratio(theme: 'light' | 'dark', foreground: string, background: string): number {
  return contrastRatio(valueIn(theme, foreground), valueIn(theme, background))
}

describe('FH-15 design tokens', () => {
  it('is byte-identical to the frozen design token file', () => {
    expect(tokensCss).toBe(designCss)
  })

  it('gives a non-square track a pill radius of at least half its height', () => {
    const switchHeight = Number.parseFloat(valueIn('light', '--switch-h'))
    const pill = Number.parseFloat(valueIn('light', '--radius-pill'))

    expect(valueIn('light', '--radius-pill')).toBe('9999px')
    expect(pill).toBeGreaterThanOrEqual(switchHeight / 2)
    expect(valueIn('light', '--radius-round')).toBe('50%')
  })

  it('uses only 4, 8, 12, 16, 24 and 32 px for spacing', () => {
    const spaces = Object.entries(scopes.base).filter(([name]) => name.startsWith('--space-'))

    expect(spaces).toHaveLength(6)
    expect(spaces.map(([, value]) => value)).toEqual(ALLOWED_SPACES)
  })

  it('has exactly five type sizes in the base scope, all in rem', () => {
    const sizes = Object.entries(scopes.base).filter(([name]) => name.startsWith('--fs-'))

    expect(sizes).toHaveLength(5)
    expect(sizes.every(([, value]) => value.endsWith('rem'))).toBe(true)
  })

  it('sets the touch target to 44px in the base scope and 56px on tablets', () => {
    expect(scopes.base['--target']).toBe('44px')
    expect(scopes.tablet['--target']).toBe('56px')
  })

  it('keeps the tablet scale larger than the base scale', () => {
    expect(scopes.tablet['--fs-body']).toBe('1.5rem')
    expect(scopes.tablet['--icon-m']).toBe('32px')
  })

  describe.each(['light', 'dark'] as const)('in %s theme', (theme) => {
    it('gives ink on background at least 7:1', () => {
      expect(ratio(theme, '--ink', '--bg')).toBeGreaterThanOrEqual(KEY_TEXT_MIN_RATIO)
    })

    it('gives ink on surface at least 7:1', () => {
      expect(ratio(theme, '--ink', '--surface')).toBeGreaterThanOrEqual(KEY_TEXT_MIN_RATIO)
    })

    it('gives second ink on surface at least 4.5:1', () => {
      expect(ratio(theme, '--ink-2', '--surface')).toBeGreaterThanOrEqual(BODY_TEXT_MIN_RATIO)
    })

    it('gives third ink on surface at least 4.5:1', () => {
      expect(ratio(theme, '--ink-3', '--surface')).toBeGreaterThanOrEqual(BODY_TEXT_MIN_RATIO)
    })

    it('gives text on accent at least 4.5:1', () => {
      expect(ratio(theme, '--on-accent', '--accent')).toBeGreaterThanOrEqual(BODY_TEXT_MIN_RATIO)
    })
  })
})

describe('FH-15 theme', () => {
  it('maps no custom property to itself', () => {
    const themeCss = readFileSync(join(import.meta.dirname, 'theme.css'), 'utf8')

    const selfReferences = [...themeCss.matchAll(/(--[\w-]+):\s*var\(\1\)/g)]

    expect(selfReferences).toEqual([])
  })
})

describe.each(['light', 'dark'] as const)('FH-139 toast chip in %s theme', (theme) => {
  it('gives background text on the ink fill at least 7:1', () => {
    expect(ratio(theme, '--bg', '--ink')).toBeGreaterThanOrEqual(KEY_TEXT_MIN_RATIO)
  })
})
