import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { MEMBER_COLOURS } from '../theme/member-colours'
import { contrastRatio } from './contrast-ratio'
import { parseTokenScopes } from './token-scopes'

const scopes = parseTokenScopes(readFileSync(join(import.meta.dirname, 'tokens.css'), 'utf8'))
const TEXT_MIN_RATIO = 4.5
const NON_TEXT_MIN_RATIO = 3
const THEMES = ['light', 'dark'] as const
const CASES = THEMES.flatMap((theme) => MEMBER_COLOURS.map(({ name }) => ({ theme, name })))

function token(theme: 'light' | 'dark', name: string): string {
  const value = theme === 'dark' ? (scopes.dark[name] ?? scopes.base[name]) : scopes.base[name]
  if (value === undefined) throw new Error(`missing token ${name}`)
  return value
}

function ratio(theme: 'light' | 'dark', foreground: string, background: string): number {
  return contrastRatio(token(theme, foreground), token(theme, background))
}

describe('FH-21 member colour contrast', () => {
  it.each(CASES)('keeps $name ink on soft readable in $theme', ({ theme, name }) => {
    expect(ratio(theme, `--member-${name}-ink`, `--member-${name}-soft`)).toBeGreaterThanOrEqual(
      TEXT_MIN_RATIO,
    )
  })

  it.each(CASES)('keeps $name ink on the page readable in $theme', ({ theme, name }) => {
    expect(ratio(theme, `--member-${name}-ink`, '--bg')).toBeGreaterThanOrEqual(TEXT_MIN_RATIO)
  })

  it.each(CASES)('keeps the $name bar visible on the page in $theme', ({ theme, name }) => {
    expect(ratio(theme, `--member-${name}`, '--bg')).toBeGreaterThanOrEqual(NON_TEXT_MIN_RATIO)
  })

  it.each(CASES)('keeps the $name bar visible on a card in $theme', ({ theme, name }) => {
    expect(ratio(theme, `--member-${name}`, '--surface')).toBeGreaterThanOrEqual(NON_TEXT_MIN_RATIO)
  })
})
