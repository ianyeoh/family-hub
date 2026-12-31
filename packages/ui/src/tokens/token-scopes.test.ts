import { describe, expect, it } from 'vitest'
import { parseTokenScopes } from './token-scopes'

describe('FH-15 token scopes', () => {
  it('returns empty scopes when the css has no matching blocks', () => {
    expect(parseTokenScopes('body { color: red; }')).toEqual({
      base: {},
      dark: {},
      systemDark: {},
      tablet: {},
    })
  })

  it('reads declarations from the root, dark, system dark and tablet blocks', () => {
    const css = `
:root { --a: 1; --b:  two ; }
[data-theme="dark"] { --a: 3; }
@media (prefers-color-scheme: dark) { :root:not([data-theme="light"]) { --a: 5; } }
@media (pointer: coarse) and (min-width: 700px) { :root { --b: 4; } }
`

    expect(parseTokenScopes(css)).toEqual({
      base: { '--a': '1', '--b': 'two' },
      dark: { '--a': '3' },
      systemDark: { '--a': '5' },
      tablet: { '--b': '4' },
    })
  })
})
