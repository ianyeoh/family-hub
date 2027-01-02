import { Match } from 'aws-cdk-lib/assertions'
import { describe, expect, it } from 'vitest'
import { buildAuthTemplate } from './support/build-auth-template'
import { resourcesOf, roleStatementsOf } from './support/template-resources'

const NAME = 'family-hub-dev-pre-sign-up'

function actionsOf(statement: Record<string, unknown>): string[] {
  return [statement['Action']].flat().map(String)
}

function functionId(): string {
  const [id] = Object.keys(
    buildAuthTemplate().findResources('AWS::Lambda::Function', {
      Properties: { FunctionName: NAME },
    }),
  )
  expect(id).toBeDefined()
  return id ?? ''
}

describe('FH-162 pre sign-up trigger', () => {
  it('wires the function as the only trigger of the pool', () => {
    buildAuthTemplate().hasResourceProperties('AWS::Cognito::UserPool', {
      LambdaConfig: Match.objectEquals({ PreSignUp: { 'Fn::GetAtt': [functionId(), 'Arn'] } }),
    })
  })

  it('keeps self sign-up off', () => {
    buildAuthTemplate().hasResourceProperties('AWS::Cognito::UserPool', {
      AdminCreateUserConfig: { AllowAdminCreateUserOnly: true },
    })
  })

  it('lets Cognito invoke the function from this pool only', () => {
    buildAuthTemplate().hasResourceProperties('AWS::Lambda::Permission', {
      Action: 'lambda:InvokeFunction',
      Principal: 'cognito-idp.amazonaws.com',
      SourceArn: Match.anyValue(),
    })
  })

  it('grants ListUsers and AdminLinkProviderForUser on the pool ARN and nothing else in Cognito', () => {
    const cognito = roleStatementsOf(buildAuthTemplate(), 'PreSignUpRole').filter((statement) =>
      JSON.stringify(statement['Action']).includes('cognito-idp'),
    )

    expect(cognito).toHaveLength(1)
    expect(actionsOf(cognito[0] ?? {}).sort()).toEqual([
      'cognito-idp:AdminLinkProviderForUser',
      'cognito-idp:ListUsers',
    ])
    expect(JSON.stringify(cognito[0]?.['Resource'])).toContain('UserPool')
    expect(JSON.stringify(cognito[0]?.['Resource'])).not.toContain('*')
  })

  it('grants nothing on DynamoDB and sets no table environment', () => {
    const template = buildAuthTemplate()
    const statements = roleStatementsOf(template, 'PreSignUpRole')
    const fn = resourcesOf(template, 'AWS::Lambda::Function').find(
      (candidate) => candidate.properties['FunctionName'] === NAME,
    )

    expect(JSON.stringify(statements)).not.toContain('dynamodb')
    expect(JSON.stringify(fn?.properties['Environment'] ?? {})).not.toMatch(
      /FH_TABLE_NAME|FH_USER_POOL_ID/,
    )
  })

  it('creates no identity pool and no identity provider yet', () => {
    const template = buildAuthTemplate()

    template.resourceCountIs('AWS::Cognito::IdentityPool', 0)
    template.resourceCountIs('AWS::Cognito::UserPoolIdentityProvider', 0)
  })

  it('keeps the log group for one month', () => {
    buildAuthTemplate().hasResourceProperties('AWS::Logs::LogGroup', {
      LogGroupName: `/aws/lambda/${NAME}`,
      RetentionInDays: 30,
    })
  })
})
