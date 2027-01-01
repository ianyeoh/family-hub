import { describe, expect, it } from 'vitest'
import { loadDailySnapshotsConfig } from './load-daily-snapshots-config'

const VALID_ENV = {
  FH_TABLE_NAME: 'family-hub-dev-main',
  FH_JOBS_QUEUE_URL: 'https://queue',
  AWS_REGION: 'us-east-1',
}

describe('loadDailySnapshotsConfig', () => {
  it('returns the table, the queue url and the region', () => {
    expect(loadDailySnapshotsConfig(VALID_ENV)).toEqual({
      tableName: 'family-hub-dev-main',
      jobsQueueUrl: 'https://queue',
      region: 'us-east-1',
    })
  })

  it('names every missing variable in one error', () => {
    expect(() => loadDailySnapshotsConfig({})).toThrow(
      'FH_TABLE_NAME, FH_JOBS_QUEUE_URL, AWS_REGION',
    )
  })
})
