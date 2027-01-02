import { Match } from 'aws-cdk-lib/assertions'
import { describe, expect, it } from 'vitest'
import { buildApiStack } from './support/build-api-stack'
import { resourcesOf, roleStatementsOf } from './support/template-resources'

const NAME = 'family-hub-dev-cleanup-invite-users'

function cleanupStatements(): Record<string, unknown>[] {
  return roleStatementsOf(buildApiStack().template, 'CleanupRole')
}

function actionsOf(statement: Record<string, unknown>): string[] {
  return [statement['Action']].flat().map(String)
}

describe('FH-197 cleanup function', () => {
  it('runs every 15 minutes', () => {
    const { template } = buildApiStack()

    template.resourceCountIs('AWS::Events::Rule', 2)
    template.hasResourceProperties('AWS::Events::Rule', {
      ScheduleExpression: 'rate(15 minutes)',
      State: 'ENABLED',
      Targets: [Match.objectLike({ Arn: Match.anyValue() })],
    })
  })

  it('targets the cleanup function only', () => {
    const { template } = buildApiStack()
    const [cleanupId] = Object.keys(
      template.findResources('AWS::Lambda::Function', { Properties: { FunctionName: NAME } }),
    )

    expect(cleanupId).toBeDefined()
    template.hasResourceProperties('AWS::Events::Rule', {
      Targets: [Match.objectLike({ Arn: { 'Fn::GetAtt': [cleanupId, 'Arn'] } })],
    })
  })

  it('grants the two Cognito actions on the pool ARN only', () => {
    const cognito = cleanupStatements().filter((statement) =>
      JSON.stringify(statement['Action']).includes('cognito-idp'),
    )

    expect(cognito).toHaveLength(1)
    expect(actionsOf(cognito[0] ?? {}).sort()).toEqual([
      'cognito-idp:AdminDeleteUser',
      'cognito-idp:AdminGetUser',
    ])
    expect(JSON.stringify(cognito[0]?.['Resource'])).toContain('GetAttUserPool')
    expect(JSON.stringify(cognito[0]?.['Resource'])).not.toContain('*')
  })

  it('grants table reads and updates on the table and the query on gsi2 only', () => {
    const table = cleanupStatements().filter((statement) =>
      JSON.stringify(statement['Action']).includes('dynamodb'),
    )
    const actions = table.flatMap(actionsOf).sort()

    expect(actions).toEqual(['dynamodb:GetItem', 'dynamodb:Query', 'dynamodb:UpdateItem'])
    const index = table.find((statement) => actionsOf(statement).includes('dynamodb:Query'))
    expect(JSON.stringify(index?.['Resource'])).toContain('/index/gsi2')
    expect(JSON.stringify(index?.['Resource'])).not.toContain('*')
  })

  it('has no wildcard action or resource outside the log group grant', () => {
    const statements = cleanupStatements().filter(
      (statement) => !JSON.stringify(statement['Action']).includes('logs:'),
    )

    expect(statements.length).toBeGreaterThan(0)
    for (const statement of statements) {
      expect(JSON.stringify(statement['Action'])).not.toContain('*')
      expect(JSON.stringify(statement['Resource'])).not.toContain('*')
    }
  })

  it('does not let the role delete items or scan', () => {
    const actions = cleanupStatements().flatMap(actionsOf)

    expect(actions).not.toContain('dynamodb:DeleteItem')
    expect(actions).not.toContain('dynamodb:Scan')
    expect(actions).not.toContain('cognito-idp:AdminCreateUser')
  })

  it('sets the table name and pool id and keeps the timeout under five minutes', () => {
    const { template } = buildApiStack()
    const cleanup = resourcesOf(template, 'AWS::Lambda::Function').find(
      (fn) => fn.properties.FunctionName === NAME,
    )

    expect(cleanup?.properties.Runtime).toBe('nodejs26.x')
    expect(Number(cleanup?.properties.Timeout)).toBeLessThan(300)
    expect(JSON.stringify(cleanup?.properties.Environment)).toContain('FH_USER_POOL_ID')
    expect(JSON.stringify(cleanup?.properties.Environment)).toContain('FH_TABLE_NAME')
  })

  it('keeps the log group 30 days', () => {
    buildApiStack().template.hasResourceProperties('AWS::Logs::LogGroup', {
      LogGroupName: `/aws/lambda/${NAME}`,
      RetentionInDays: 30,
    })
  })
})
