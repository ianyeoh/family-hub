import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { MEMBER_COLOURS } from '../theme/member-colours'
import { parseTokenScopes } from './token-scopes'

const tokensCss = readFileSync(join(import.meta.dirname, 'tokens.css'), 'utf8')
const light = parseTokenScopes(tokensCss).base
const MEMBER_BASE = /^--member-([a-z]+)$/

function memberNamesInFileOrder(): string[] {
  return Object.keys(light).flatMap((token) => MEMBER_BASE.exec(token)?.[1] ?? [])
}

describe('FH-21 member colours match the tokens', () => {
  it('lists the members in token file order', () => {
    expect(MEMBER_COLOURS.map(({ name }) => name)).toEqual(memberNamesInFileOrder())
  })

  it.each(MEMBER_COLOURS)('uses the light value of --member-$name as hex', ({ name, hex }) => {
    expect(hex).toBe(light[`--member-${name}`])
  })
})
