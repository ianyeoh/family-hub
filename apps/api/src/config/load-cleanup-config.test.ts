import { describe, expect, it } from 'vitest'
import { loadCleanupConfig } from './load-cleanup-config'

const VALID_ENV = {
  FH_TABLE_NAME: 'family-hub-dev-main',
  FH_USER_POOL_ID: 'us-east-1_abc',
  AWS_REGION: 'us-east-1',
}

describe('loadCleanupConfig', () => {
  it('returns the table, the pool and the region', () => {
    expect(loadCleanupConfig(VALID_ENV)).toEqual({
      tableName: 'family-hub-dev-main',
      userPoolId: 'us-east-1_abc',
      region: 'us-east-1',
    })
  })

  it('names every missing variable in one error', () => {
    expect(() => loadCleanupConfig({})).toThrow('FH_TABLE_NAME, FH_USER_POOL_ID, AWS_REGION')
  })

  it('rejects an empty pool id', () => {
    expect(() => loadCleanupConfig({ ...VALID_ENV, FH_USER_POOL_ID: '' })).toThrow(
      'FH_USER_POOL_ID',
    )
  })
})
