import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { parseTokenScopes } from './token-scopes'

const scopes = parseTokenScopes(readFileSync(join(import.meta.dirname, 'tokens.css'), 'utf8'))
const MEMBER_TOKEN = /^--member-/

function onlyTokens(
  scope: Record<string, string>,
  keep: (name: string) => boolean,
): Record<string, string> {
  return Object.fromEntries(Object.entries(scope).filter(([name]) => keep(name)))
}

describe('FH-21 dark scopes', () => {
  it('defines no member colour tokens', () => {
    expect(Object.keys(onlyTokens(scopes.dark, (name) => MEMBER_TOKEN.test(name)))).toHaveLength(0)
    expect(Object.keys(onlyTokens(scopes.base, (name) => MEMBER_TOKEN.test(name)))).toHaveLength(0)
  })

  it('keeps the system dark block identical to the manual dark block', () => {
    const isToken = (name: string): boolean => name.startsWith('--')

    expect(onlyTokens(scopes.systemDark, isToken)).toEqual(onlyTokens(scopes.dark, isToken))
  })
})
