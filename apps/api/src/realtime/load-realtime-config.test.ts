import { describe, expect, it } from 'vitest'
import { loadRealtimeConfig } from './load-realtime-config'

const ENV = { FH_TABLE_NAME: 't', FH_USER_POOL_ID: 'p', FH_USER_POOL_CLIENT_ID: 'c' }

describe('F46 realtime config', () => {
  it('reads the table and pool names from the environment', () => {
    expect(loadRealtimeConfig(ENV)).toEqual({
      tableName: 't',
      userPoolId: 'p',
      userPoolClientId: 'c',
    })
  })

  it('throws when a setting is missing', () => {
    expect(() => loadRealtimeConfig({ ...ENV, FH_USER_POOL_ID: '' })).toThrow('FH_USER_POOL_ID')
  })
})
