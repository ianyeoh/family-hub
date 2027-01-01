import { describe, expect, it } from 'vitest'
import {
  loadApiConfig,
  loadAuthorizerConfig,
  loadProjectorConfig,
  loadWorkerConfig,
} from './load-api-config'

const VALID_ENV = {
  FH_STAGE: 'dev',
  FH_REGION: 'us-east-1',
  FH_TABLE_NAME: 'family-hub-dev-main',
  FH_DOCUMENTS_BUCKET: 'documents',
  FH_USER_POOL_ID: 'us-east-1_abc',
  FH_USER_POOL_CLIENT_ID: 'client',
  FH_WEB_ORIGIN: 'https://example.cloudfront.net',
  FH_LOG_LEVEL: 'info',
  FH_JOBS_QUEUE_URL: 'https://sqs.us-east-1.amazonaws.com/123456789012/family-hub-dev-jobs',
  FH_REALTIME_HTTP_ENDPOINT: 'abc123.appsync-api.us-east-1.amazonaws.com',
  FH_CONNECTION_PARAM_PREFIX: '/family-hub/dev/connections',
}

describe('loadApiConfig', () => {
  it('returns the typed config', () => {
    expect(loadApiConfig(VALID_ENV)).toEqual({
      stage: 'dev',
      region: 'us-east-1',
      tableName: 'family-hub-dev-main',
      documentsBucket: 'documents',
      userPoolId: 'us-east-1_abc',
      userPoolClientId: 'client',
      webOrigin: 'https://example.cloudfront.net',
      logLevel: 'info',
      jobsQueueUrl: 'https://sqs.us-east-1.amazonaws.com/123456789012/family-hub-dev-jobs',
      realtimeHttpEndpoint: 'abc123.appsync-api.us-east-1.amazonaws.com',
      connectionParamPrefix: '/family-hub/dev/connections',
    })
  })

  it('names every missing variable in one error', () => {
    expect(() => loadApiConfig({ FH_STAGE: 'dev', FH_REGION: '' })).toThrow(
      /FH_REGION, FH_TABLE_NAME, FH_DOCUMENTS_BUCKET, FH_USER_POOL_ID, FH_USER_POOL_CLIENT_ID, FH_WEB_ORIGIN, FH_LOG_LEVEL, FH_JOBS_QUEUE_URL, FH_REALTIME_HTTP_ENDPOINT, FH_CONNECTION_PARAM_PREFIX/,
    )
  })

  it('accepts an empty FH_WEB_ORIGIN', () => {
    expect(loadApiConfig({ ...VALID_ENV, FH_WEB_ORIGIN: '' }).webOrigin).toBe('')
  })

  it('rejects a connection parameter prefix that is not an absolute path', () => {
    for (const value of ['', 'connections', '/family-hub/dev/connections/']) {
      expect(() => loadApiConfig({ ...VALID_ENV, FH_CONNECTION_PARAM_PREFIX: value })).toThrow(
        'FH_CONNECTION_PARAM_PREFIX',
      )
    }
  })

  it('rejects an empty required variable', () => {
    expect(() => loadApiConfig({ ...VALID_ENV, FH_TABLE_NAME: '' })).toThrow('FH_TABLE_NAME')
  })
})

describe('loadAuthorizerConfig', () => {
  it('reads only the pool variables', () => {
    expect(
      loadAuthorizerConfig({ FH_USER_POOL_ID: 'pool', FH_USER_POOL_CLIENT_ID: 'client' }),
    ).toEqual({ userPoolId: 'pool', userPoolClientId: 'client' })
  })

  it('names the missing pool variables', () => {
    expect(() => loadAuthorizerConfig({})).toThrow('FH_USER_POOL_ID, FH_USER_POOL_CLIENT_ID')
  })
})

describe('loadWorkerConfig', () => {
  it('reads the table, region and queue url', () => {
    expect(
      loadWorkerConfig({
        FH_TABLE_NAME: 'family-hub-dev-main',
        FH_JOBS_QUEUE_URL: 'https://queue',
        FH_REALTIME_HTTP_ENDPOINT: 'events.example.com',
        FH_DOCUMENTS_BUCKET: 'documents',
        AWS_REGION: 'us-east-1',
      }),
    ).toEqual({
      tableName: 'family-hub-dev-main',
      region: 'us-east-1',
      jobsQueueUrl: 'https://queue',
      realtimeHttpEndpoint: 'events.example.com',
      documentsBucket: 'documents',
    })
  })

  it('names every missing variable in one error', () => {
    expect(() => loadWorkerConfig({})).toThrow(
      /FH_TABLE_NAME, FH_JOBS_QUEUE_URL, FH_REALTIME_HTTP_ENDPOINT, FH_DOCUMENTS_BUCKET, AWS_REGION/,
    )
  })
})

describe('loadProjectorConfig', () => {
  it('reads the table, region and realtime endpoint', () => {
    expect(
      loadProjectorConfig({
        FH_TABLE_NAME: 'family-hub-dev-main',
        FH_REALTIME_HTTP_ENDPOINT: 'events.example.com',
        AWS_REGION: 'us-east-1',
      }),
    ).toEqual({
      tableName: 'family-hub-dev-main',
      region: 'us-east-1',
      realtimeHttpEndpoint: 'events.example.com',
    })
  })

  it('names every missing variable', () => {
    expect(() => loadProjectorConfig({})).toThrow(
      /FH_TABLE_NAME, FH_REALTIME_HTTP_ENDPOINT, AWS_REGION/,
    )
  })
})
