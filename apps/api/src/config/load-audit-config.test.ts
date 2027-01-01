import { describe, expect, it } from 'vitest'
import { loadAuditConfig } from './load-audit-config'

describe('F78 loadAuditConfig', () => {
  it('returns the table and the region', () => {
    expect(
      loadAuditConfig({ FH_TABLE_NAME: 'family-hub-dev-main', AWS_REGION: 'us-east-1' }),
    ).toEqual({
      tableName: 'family-hub-dev-main',
      region: 'us-east-1',
    })
  })

  it('names every missing variable in one error', () => {
    expect(() => loadAuditConfig({})).toThrow('FH_TABLE_NAME, AWS_REGION')
  })
})
