import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { THEME_COLOURS } from '../theme/theme-colour'
import { parseTokenScopes } from './token-scopes'

const scopes = parseTokenScopes(readFileSync(join(import.meta.dirname, 'tokens.css'), 'utf8'))

describe('FH-21 theme colour matches the tokens', () => {
  it('uses the page background of each theme for the browser bar', () => {
    expect(THEME_COLOURS).toEqual({ light: scopes.base['--bg'], dark: scopes.dark['--bg'] })
  })
})
