import { describe, expect, it } from 'vitest'
import { loadPreSignUpConfig } from './load-pre-sign-up-config'

describe('loadPreSignUpConfig', () => {
  it('returns the table and the region', () => {
    expect(
      loadPreSignUpConfig({ FH_TABLE_NAME: 'family-hub-dev-main', AWS_REGION: 'us-east-1' }),
    ).toEqual({ tableName: 'family-hub-dev-main', region: 'us-east-1' })
  })

  it('names every missing variable in one error', () => {
    expect(() => loadPreSignUpConfig({})).toThrow('FH_TABLE_NAME, AWS_REGION')
  })
})
