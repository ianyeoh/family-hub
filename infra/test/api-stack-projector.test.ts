import { Match } from 'aws-cdk-lib/assertions'
import { describe, expect, it } from 'vitest'
import { buildApiStack } from './support/build-api-stack'
import { policyStatementsFor, resourcesOf } from './support/template-resources'

function actionsOf(prefix: string): string[] {
  return policyStatementsFor(buildApiStack().template, prefix).flatMap((statement) =>
    [statement.Action].flat().map(String),
  )
}

describe('F185 projector function', () => {
  it('runs on nodejs26.x arm64 with 1769 MB and 60 seconds', () => {
    buildApiStack().template.hasResourceProperties('AWS::Lambda::Function', {
      FunctionName: 'family-hub-dev-projector',
      Runtime: 'nodejs26.x',
      Architectures: ['arm64'],
      MemorySize: 1769,
      Timeout: 60,
    })
  })

  it('keeps the projector log group 30 days', () => {
    buildApiStack().template.hasResourceProperties('AWS::Logs::LogGroup', {
      LogGroupName: '/aws/lambda/family-hub-dev-projector',
      RetentionInDays: 30,
    })
  })

  it('the projector has a stream source filtered on UPD#', () => {
    const mappings = resourcesOf(buildApiStack().template, 'AWS::Lambda::EventSourceMapping')
    const stream = mappings.find(
      (mapping) =>
        mapping.properties.StartingPosition === 'LATEST' && mapping.properties.BatchSize === 1,
    )

    expect(stream?.properties.BatchSize).toBe(1)
    expect(JSON.stringify(stream?.properties.FilterCriteria)).toContain('UPD#')
    expect(JSON.stringify(stream?.properties.FilterCriteria)).toContain('INSERT')
  })

  it('sends failed stream records to the dead-letter queue after 3 attempts', () => {
    buildApiStack().template.hasResourceProperties('AWS::Lambda::EventSourceMapping', {
      MaximumRetryAttempts: 3,
      MaximumRecordAgeInSeconds: 3600,
      DestinationConfig: { OnFailure: { Destination: Match.anyValue() } },
    })
  })

  it('grants the projector only the table actions it writes and reads with', () => {
    const table = policyStatementsFor(buildApiStack().template, 'ProjectorRole')
      .filter((statement) => JSON.stringify(statement.Action).includes('dynamodb:Query'))
      .flatMap((statement) => [statement.Action].flat().map(String))

    expect(table.sort()).toEqual([
      'dynamodb:GetItem',
      'dynamodb:PutItem',
      'dynamodb:Query',
      'dynamodb:UpdateItem',
    ])
  })

  it('no IAM action is *', () => {
    const actions = actionsOf('ProjectorRole')

    expect(actions.length).toBeGreaterThan(0)
    for (const action of actions) expect(action).not.toContain('*')
  })

  it('grants the projector no bucket, queue read or delete action', () => {
    const actions = actionsOf('ProjectorRole')

    expect(actions.filter((action) => /^(s3|cognito-idp):/.test(action))).toEqual([])
    expect(actions).not.toContain('dynamodb:DeleteItem')
    expect(actions).not.toContain('sqs:ReceiveMessage')
  })
})
