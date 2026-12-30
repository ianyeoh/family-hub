import { describe, expect, it } from 'vitest'
import { buildStackName } from './stack-name.ts'

describe('F15 stack names', () => {
  it('prefixes the stack name with FamilyHub and the stage when building a dev budget stack name', () => {
    expect(buildStackName('dev', 'Budget')).toBe('FamilyHub-dev-Budget')
  })
})
