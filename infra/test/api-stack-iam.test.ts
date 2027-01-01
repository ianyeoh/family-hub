import { Template } from 'aws-cdk-lib/assertions'
import { describe, expect, it } from 'vitest'
import { buildApiStack } from './support/build-api-stack'
import { resourcesOf, roleStatementsOf, statementsOf } from './support/template-resources'

const build = buildApiStack

function actionsOf(template: Template): string[] {
  return statementsOf(template, 'AWS::IAM::Policy').flatMap((statement) => {
    const action = statement.Action
    return Array.isArray(action) ? action.map(String) : [String(action)]
  })
}

describe('FH-37 api stack permissions', () => {
  it('uses no IAM action with a wildcard', () => {
    const actions = actionsOf(build().template)

    expect(actions.length).toBeGreaterThan(0)
    for (const action of actions) expect(action).not.toContain('*')
  })

  it('grants no managed policy and no principal other than lambda', () => {
    const roles = resourcesOf(build().template, 'AWS::IAM::Role')

    expect(roles).toHaveLength(6)
    for (const role of roles) {
      expect(role.properties.ManagedPolicyArns).toBeUndefined()
      expect(JSON.stringify(role.properties.AssumeRolePolicyDocument)).not.toContain('"AWS"')
    }
  })

  it('limits the api role to table, index and documents bucket access', () => {
    const actions = roleStatementsOf(build().template, 'ApiRole').flatMap((statement) =>
      [statement.Action].flat().map(String),
    )

    expect(actions).toContain('dynamodb:Query')
    expect(actions).not.toContain('dynamodb:Scan')
    expect(actions).not.toContain('dynamodb:DeleteTable')
    expect(actions.filter((action) => action.startsWith('s3:')).sort()).toEqual([
      's3:DeleteObject',
      's3:GetObject',
      's3:ListBucket',
      's3:PutObject',
    ])
  })

  it('grants the api role the four invite Cognito actions on the pool ARN only', () => {
    const { template } = build()
    const statements = statementsOf(template, 'AWS::IAM::Policy').filter((statement) =>
      JSON.stringify(statement.Action).includes('cognito-idp'),
    )

    const api = statements.filter((item) => JSON.stringify(item.Action).includes('AdminCreateUser'))

    expect(statements).toHaveLength(2)
    expect(api).toHaveLength(1)
    const [statement] = api
    expect(statement?.Effect).toBe('Allow')
    expect([statement?.Action].flat().sort()).toEqual([
      'cognito-idp:AdminCreateUser',
      'cognito-idp:AdminDeleteUser',
      'cognito-idp:AdminGetUser',
      'cognito-idp:AdminSetUserPassword',
    ])
    expect(JSON.stringify(statement?.Resource)).toContain('GetAttUserPool')
    expect(JSON.stringify(statement?.Resource)).not.toContain('*')
  })

  it('keeps the api timeout under five minutes', () => {
    const functions = resourcesOf(build().template, 'AWS::Lambda::Function')
    const api = functions.find((item) => item.properties.FunctionName === 'family-hub-dev-api')

    expect(Number(api?.properties.Timeout)).toBeLessThan(300)
  })
})
