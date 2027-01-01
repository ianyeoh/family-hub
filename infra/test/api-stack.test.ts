import { Validations } from 'aws-cdk-lib'
import { Match, Template } from 'aws-cdk-lib/assertions'
import { AwsSolutionsChecks } from 'cdk-nag'
import { describe, expect, it } from 'vitest'
import { buildApiStack } from './support/build-api-stack'
import { resourcesOf, statementsOf } from './support/template-resources'

const build = buildApiStack

function actionsOf(template: Template): string[] {
  return statementsOf(template, 'AWS::IAM::Policy').flatMap((statement) => {
    const action = statement.Action
    return Array.isArray(action) ? action.map(String) : [String(action)]
  })
}

describe('FH-37 api stack', () => {
  it('is named FamilyHub-Dev-Api', () => {
    expect(build().stack.stackName).toBe('FamilyHub-Dev-Api')
  })

  it('runs the api function on nodejs26.x arm64 with 512 MB', () => {
    build().template.hasResourceProperties('AWS::Lambda::Function', {
      FunctionName: 'family-hub-dev-api',
      Runtime: 'nodejs26.x',
      Architectures: ['arm64'],
      MemorySize: 512,
      Timeout: 10,
      Handler: 'index.handler',
    })
  })

  it('runs the authorizer on nodejs26.x arm64 with 256 MB and 5 seconds', () => {
    build().template.hasResourceProperties('AWS::Lambda::Function', {
      FunctionName: 'family-hub-dev-authorizer',
      Runtime: 'nodejs26.x',
      Architectures: ['arm64'],
      MemorySize: 256,
      Timeout: 5,
    })
  })

  it('passes the contract environment to the api function', () => {
    build().template.hasResourceProperties('AWS::Lambda::Function', {
      FunctionName: 'family-hub-dev-api',
      Environment: {
        Variables: Match.objectLike({
          FH_STAGE: 'dev',
          FH_WEB_ORIGIN: '',
          FH_LOG_LEVEL: 'info',
          FH_TABLE_NAME: Match.anyValue(),
          FH_DOCUMENTS_BUCKET: Match.anyValue(),
          FH_USER_POOL_ID: Match.anyValue(),
          FH_USER_POOL_CLIENT_ID: Match.anyValue(),
          FH_REGION: Match.anyValue(),
        }),
      },
    })
  })

  it('keeps logs 30 days', () => {
    const { template } = build()

    template.resourceCountIs('AWS::Logs::LogGroup', 4)
    for (const group of resourcesOf(template, 'AWS::Logs::LogGroup')) {
      expect(group.properties.RetentionInDays).toBe(30)
    }
  })

  it('uses no IAM action with a wildcard', () => {
    const actions = actionsOf(build().template)

    expect(actions.length).toBeGreaterThan(0)
    for (const action of actions) expect(action).not.toContain('*')
  })

  it('grants no managed policy and no principal other than lambda', () => {
    const roles = resourcesOf(build().template, 'AWS::IAM::Role')

    expect(roles).toHaveLength(3)
    for (const role of roles) {
      expect(role.properties.ManagedPolicyArns).toBeUndefined()
      expect(JSON.stringify(role.properties.AssumeRolePolicyDocument)).not.toContain('"AWS"')
    }
  })

  it('limits the api role to table, index and documents bucket access', () => {
    const actions = actionsOf(build().template)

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

    expect(statements).toHaveLength(1)
    const [statement] = statements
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

  it('gives every route an authoriser', () => {
    const routes = resourcesOf(build().template, 'AWS::ApiGatewayV2::Route')

    expect(routes).toHaveLength(1)
    for (const route of routes) {
      expect(route.properties.AuthorizationType).toBe('CUSTOM')
      expect(route.properties.AuthorizerId).toBeDefined()
    }
    expect(JSON.stringify(build().template.toJSON())).not.toContain('"NONE"')
  })

  it('routes ANY /api/{proxy+} and nothing else', () => {
    build().template.hasResourceProperties('AWS::ApiGatewayV2::Route', {
      RouteKey: 'ANY /api/{proxy+}',
    })
  })

  it('uses one request authoriser with simple responses, no identity source and no cache', () => {
    const { template } = build()

    template.resourceCountIs('AWS::ApiGatewayV2::Authorizer', 1)
    template.hasResourceProperties('AWS::ApiGatewayV2::Authorizer', {
      AuthorizerType: 'REQUEST',
      AuthorizerPayloadFormatVersion: '2.0',
      EnableSimpleResponses: true,
      AuthorizerResultTtlInSeconds: 0,
      IdentitySource: [],
    })
  })

  it('takes the public routes from the shared list only', () => {
    const { template } = build()

    template.hasResourceProperties('AWS::Lambda::Function', {
      FunctionName: 'family-hub-dev-authorizer',
      Environment: {
        Variables: Match.objectEquals({
          FH_USER_POOL_ID: Match.anyValue(),
          FH_USER_POOL_CLIENT_ID: Match.anyValue(),
        }),
      },
    })
    expect(JSON.stringify(template.toJSON())).not.toContain('/api/health')
  })

  it('sets access logs with a fixed format and 30-day retention', () => {
    const { template } = build()

    template.hasResourceProperties('AWS::ApiGatewayV2::Stage', {
      StageName: '$default',
      AccessLogSettings: {
        DestinationArn: Match.anyValue(),
        Format: JSON.stringify({
          requestId: '$context.requestId',
          routeKey: '$context.routeKey',
          status: '$context.status',
          responseLatency: '$context.responseLatency',
        }),
      },
    })
    template.hasResourceProperties('AWS::Logs::LogGroup', {
      LogGroupName: '/family-hub/dev/api-access',
      RetentionInDays: 30,
    })
  })

  it('writes no header and no body to access logs and no data trace', () => {
    const json = JSON.stringify(build().template.toJSON())

    expect(json).not.toContain('DataTraceEnabled')
    expect(json).not.toMatch(/\$context\.(requestOverride|responseOverride)/)
    expect(json).not.toMatch(/\$request\.(header|body)/)
  })

  it('sets the stage throttle to 20 per second and burst 40', () => {
    build().template.hasResourceProperties('AWS::ApiGatewayV2::Stage', {
      DefaultRouteSettings: { ThrottlingRateLimit: 20, ThrottlingBurstLimit: 40 },
    })
  })

  it('lets only API Gateway invoke the functions, with a source ARN', () => {
    const permissions = resourcesOf(build().template, 'AWS::Lambda::Permission')

    expect(permissions).toHaveLength(2)
    for (const permission of permissions) {
      expect(permission.properties.Principal).toBe('apigateway.amazonaws.com')
      expect(permission.properties.SourceArn).toBeDefined()
    }
  })

  it('creates no function URL and only the jobs queue and its dead-letter queue', () => {
    const { template } = build()

    template.resourceCountIs('AWS::Lambda::Url', 0)
    template.resourceCountIs('AWS::SQS::Queue', 2)
  })

  it('exports the API endpoint', () => {
    expect(build().template.toJSON().Outputs).toHaveProperty('ApiEndpoint')
  })

  it('has no unacknowledged cdk-nag finding', () => {
    const { app } = build()
    Validations.of(app).addPlugins(new AwsSolutionsChecks(app, { verbose: true }))

    expect(() => app.synth()).not.toThrow()
  })
})
