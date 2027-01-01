import { describe, expect, it } from 'vitest'
import { buildApiStack } from './support/build-api-stack'
import { policyStatementsFor, resourcesOf } from './support/template-resources'

const AUDIT_BATCH_SIZE = 10

function actionsOf(prefix: string): string[] {
  return policyStatementsFor(buildApiStack().template, prefix).flatMap((statement) =>
    [statement.Action].flat().map(String),
  )
}

function auditMapping(): Record<string, unknown> {
  const mappings = resourcesOf(buildApiStack().template, 'AWS::Lambda::EventSourceMapping')
  const found = mappings.find((mapping) => mapping.properties.BatchSize === AUDIT_BATCH_SIZE)
  return found?.properties ?? {}
}

describe('F78 audit function', () => {
  it('runs on nodejs26.x arm64 with 512 MB and 60 seconds', () => {
    buildApiStack().template.hasResourceProperties('AWS::Lambda::Function', {
      FunctionName: 'family-hub-dev-audit',
      Runtime: 'nodejs26.x',
      Architectures: ['arm64'],
      MemorySize: 512,
      Timeout: 60,
    })
  })

  it('keeps the audit log group 30 days', () => {
    buildApiStack().template.hasResourceProperties('AWS::Logs::LogGroup', {
      LogGroupName: '/aws/lambda/family-hub-dev-audit',
      RetentionInDays: 30,
    })
  })

  it('reads the stream from LATEST in batches of 10 with 3 retries and batch bisecting', () => {
    const mapping = auditMapping()

    expect(mapping['StartingPosition']).toBe('LATEST')
    expect(mapping['MaximumRetryAttempts']).toBe(3)
    expect(mapping['BisectBatchOnFunctionError']).toBe(true)
  })

  it('filters the audit stream source on inserted UPD# items only', () => {
    const pattern = {
      eventName: ['INSERT'],
      dynamodb: { Keys: { sk: { S: [{ prefix: 'UPD#' }] } } },
    }

    buildApiStack().template.hasResourceProperties('AWS::Lambda::EventSourceMapping', {
      BatchSize: AUDIT_BATCH_SIZE,
      FilterCriteria: { Filters: [{ Pattern: JSON.stringify(pattern) }] },
    })
  })

  it('sets no failure destination on the audit stream source', () => {
    expect(auditMapping()['DestinationConfig']).toBeUndefined()
  })

  it('audit Lambda has no IAM statement with a * action', () => {
    const actions = actionsOf('AuditRole')

    expect(actions.length).toBeGreaterThan(0)
    for (const action of actions) expect(action).not.toContain('*')
  })

  it('grants the audit role only GetItem, Query and PutItem on the table', () => {
    const table = policyStatementsFor(buildApiStack().template, 'AuditRole')
      .filter((statement) => JSON.stringify(statement.Action).includes('dynamodb:Query'))
      .flatMap((statement) => [statement.Action].flat().map(String))

    expect(table.sort()).toEqual(['dynamodb:GetItem', 'dynamodb:PutItem', 'dynamodb:Query'])
  })

  it('grants the audit role no bucket, queue or publish action', () => {
    const actions = actionsOf('AuditRole')

    expect(actions.filter((action) => /^(s3|sqs|appsync|cognito-idp):/.test(action))).toEqual([])
    expect(actions).not.toContain('dynamodb:DeleteItem')
    expect(actions).not.toContain('dynamodb:UpdateItem')
  })
})
