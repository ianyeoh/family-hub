import { Match } from 'aws-cdk-lib/assertions'
import { describe, expect, it } from 'vitest'
import { buildApiStack } from './support/build-api-stack'
import { resourcesOf, roleStatementsOf, statementsOf } from './support/template-resources'

const NAME = 'family-hub-dev-daily-snapshots'

function actionsOf(statement: Record<string, unknown>): string[] {
  return [statement['Action']].flat().map(String)
}

function statementsFor(role: string, service: string): Record<string, unknown>[] {
  return roleStatementsOf(buildApiStack().template, role).filter((statement) =>
    actionsOf(statement).some((action) => action.startsWith(`${service}:`)),
  )
}

describe('FH-79 daily snapshots', () => {
  it('has a daily schedule', () => {
    buildApiStack().template.hasResourceProperties('AWS::Events::Rule', {
      Name: NAME,
      ScheduleExpression: 'rate(1 day)',
      State: 'ENABLED',
      Targets: [Match.objectLike({ Arn: Match.anyValue() })],
    })
  })

  it('targets the daily snapshots function only', () => {
    const { template } = buildApiStack()
    const [functionId] = Object.keys(
      template.findResources('AWS::Lambda::Function', { Properties: { FunctionName: NAME } }),
    )

    expect(functionId).toBeDefined()
    template.hasResourceProperties('AWS::Events::Rule', {
      Name: NAME,
      Targets: [Match.objectLike({ Arn: { 'Fn::GetAtt': [functionId, 'Arn'] } })],
    })
  })

  it('runs on nodejs26.x arm64 with 256 MB and a 60 second timeout', () => {
    const fn = resourcesOf(buildApiStack().template, 'AWS::Lambda::Function').find(
      (candidate) => candidate.properties.FunctionName === NAME,
    )

    expect(fn?.properties).toMatchObject({
      Runtime: 'nodejs26.x',
      Architectures: ['arm64'],
      MemorySize: 256,
      Timeout: 60,
    })
  })

  it('keeps the log group 30 days', () => {
    buildApiStack().template.hasResourceProperties('AWS::Logs::LogGroup', {
      LogGroupName: `/aws/lambda/${NAME}`,
      RetentionInDays: 30,
    })
  })

  it('grants the function dynamodb:Scan on the table and sqs:SendMessage on the jobs queue only', () => {
    const table = statementsFor('DailySnapshotsRole', 'dynamodb')
    const queue = statementsFor('DailySnapshotsRole', 'sqs')

    expect(table.flatMap(actionsOf)).toEqual(['dynamodb:Scan'])
    expect(JSON.stringify(table[0]?.['Resource'])).not.toContain('*')
    expect(queue.flatMap(actionsOf)).toEqual(['sqs:SendMessage'])
    expect(JSON.stringify(queue[0]?.['Resource'])).toContain('JobsQueue')
  })

  it('grants the worker s3:PutObject and s3:PutObjectTagging on the daily prefix only', () => {
    const s3 = statementsFor('WorkerRole', 's3')

    expect(s3).toHaveLength(1)
    expect(actionsOf(s3[0] ?? {}).sort()).toEqual(['s3:PutObject', 's3:PutObjectTagging'])
    expect(JSON.stringify(s3[0]?.['Resource'])).toContain('/*/docs/*/daily/*')
  })

  it('passes the documents bucket name to the worker', () => {
    const worker = resourcesOf(buildApiStack().template, 'AWS::Lambda::Function').find(
      (candidate) => candidate.properties.FunctionName === 'family-hub-dev-worker',
    )

    expect(JSON.stringify(worker?.properties.Environment)).toContain('FH_DOCUMENTS_BUCKET')
  })

  it('has no IAM statement with a * action', () => {
    const statements = statementsOf(buildApiStack().template, 'AWS::IAM::Policy')

    expect(statements.length).toBeGreaterThan(0)
    for (const statement of statements) {
      for (const action of actionsOf(statement)) expect(action).not.toBe('*')
      for (const action of actionsOf(statement)) expect(action).not.toMatch(/:\*$/)
    }
  })
})
