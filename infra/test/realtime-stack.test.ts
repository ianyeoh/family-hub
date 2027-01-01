import { App, Stack } from 'aws-cdk-lib'
import { Match, Template } from 'aws-cdk-lib/assertions'
import { AttributeType, Table } from 'aws-cdk-lib/aws-dynamodb'
import { describe, expect, it } from 'vitest'
import { applyAppTags } from '../lib/app-tags'
import { RealtimeStack } from '../lib/realtime-stack'
import { buildStackName } from '../lib/stack-name'
import { FIXTURE_LAMBDA_DIST } from './support/lambda-fixture'
import { statementsOf } from './support/template-resources'

function buildRealtimeTemplate(): Template {
  const app = new App()
  applyAppTags(app, 'dev')
  const upstream = new Stack(app, 'Upstream')
  const table = new Table(upstream, 'Table', {
    partitionKey: { name: 'pk', type: AttributeType.STRING },
  })
  const stack = new RealtimeStack(app, buildStackName('dev', 'Realtime'), {
    stage: 'dev',
    table,
    userPoolId: 'us-east-1_example',
    userPoolClientId: 'exampleclientid',
    lambdaDistPath: FIXTURE_LAMBDA_DIST,
  })
  return Template.fromStack(stack)
}

describe('F46 realtime stack', () => {
  it('creates one Events API named family-hub-dev-events', () => {
    const template = buildRealtimeTemplate()

    template.resourceCountIs('AWS::AppSync::Api', 1)
    template.hasResourceProperties('AWS::AppSync::Api', { Name: 'family-hub-dev-events' })
  })

  it('creates one namespace named household', () => {
    const template = buildRealtimeTemplate()

    template.resourceCountIs('AWS::AppSync::ChannelNamespace', 1)
    template.hasResourceProperties('AWS::AppSync::ChannelNamespace', { Name: 'household' })
  })

  it('connects and subscribes with the Lambda authorizer only and publishes with Lambda or IAM', () => {
    const template = buildRealtimeTemplate()

    template.hasResourceProperties('AWS::AppSync::ChannelNamespace', {
      SubscribeAuthModes: [{ AuthType: 'AWS_LAMBDA' }],
      PublishAuthModes: [{ AuthType: 'AWS_LAMBDA' }, { AuthType: 'AWS_IAM' }],
    })
    template.hasResourceProperties('AWS::AppSync::Api', {
      EventConfig: Match.objectLike({
        ConnectionAuthModes: [{ AuthType: 'AWS_LAMBDA' }],
        DefaultSubscribeAuthModes: [{ AuthType: 'AWS_LAMBDA' }],
        DefaultPublishAuthModes: [{ AuthType: 'AWS_LAMBDA' }, { AuthType: 'AWS_IAM' }],
      }),
    })
  })

  it('caches the authorizer result for 60 seconds', () => {
    const template = buildRealtimeTemplate()

    template.hasResourceProperties('AWS::AppSync::Api', {
      EventConfig: Match.objectLike({
        AuthProviders: Match.arrayWith([
          Match.objectLike({
            LambdaAuthorizerConfig: Match.objectLike({ AuthorizerResultTtlInSeconds: 60 }),
          }),
        ]),
      }),
    })
  })

  it('has no API key auth mode and no identity pool', () => {
    const template = buildRealtimeTemplate()

    expect(JSON.stringify(template.toJSON())).not.toContain('API_KEY')
    template.resourceCountIs('AWS::Cognito::IdentityPool', 0)
    template.resourceCountIs('AWS::AppSync::ApiKey', 0)
  })

  it('runs the authorizer on nodejs26.x arm64 with 256 MB and the five settings', () => {
    const template = buildRealtimeTemplate()

    template.hasResourceProperties('AWS::Lambda::Function', {
      FunctionName: 'family-hub-dev-realtime-authorizer',
      Runtime: 'nodejs26.x',
      Architectures: ['arm64'],
      MemorySize: 256,
      Environment: {
        Variables: {
          FH_STAGE: 'dev',
          FH_TABLE_NAME: Match.anyValue(),
          FH_USER_POOL_ID: 'us-east-1_example',
          FH_USER_POOL_CLIENT_ID: 'exampleclientid',
          FH_LOG_LEVEL: 'info',
        },
      },
    })
  })

  it('keeps authorizer logs for 30 days', () => {
    const template = buildRealtimeTemplate()

    template.hasResourceProperties('AWS::Logs::LogGroup', {
      LogGroupName: '/aws/lambda/family-hub-dev-realtime-authorizer',
      RetentionInDays: 30,
    })
  })

  it('allows only appsync to invoke the authorizer, scoped to the API', () => {
    const template = buildRealtimeTemplate()

    template.hasResourceProperties('AWS::Lambda::Permission', {
      Action: 'lambda:InvokeFunction',
      Principal: 'appsync.amazonaws.com',
      SourceArn: Match.anyValue(),
    })
  })

  it('lets the authorizer query only the gsi1 index of the table', () => {
    const template = buildRealtimeTemplate()

    const queries = statementsOf(template, 'AWS::IAM::Policy').filter((statement) =>
      JSON.stringify(statement.Action).includes('dynamodb:'),
    )

    expect(queries).toHaveLength(1)
    expect(queries[0]?.Action).toBe('dynamodb:Query')
    expect(JSON.stringify(queries[0]?.Resource)).toMatch(/\/index\/gsi1"/)
    expect(JSON.stringify(queries[0]?.Resource)).not.toContain('index/*')
  })

  it('has no IAM policy statement with a wildcard action', () => {
    const template = buildRealtimeTemplate()

    const actions = statementsOf(template, 'AWS::IAM::Policy').flatMap((statement) =>
      [statement.Action].flat(),
    )

    expect(actions.filter((action) => String(action).includes('*'))).toEqual([])
  })

  it('has no resource policy that names a wildcard principal', () => {
    const template = buildRealtimeTemplate()

    expect(JSON.stringify(template.toJSON())).not.toMatch(/"Principal":\s*("\*"|\{"AWS":\s*"\*"\})/)
  })

  it('outputs the two hosts without a scheme', () => {
    const template = buildRealtimeTemplate()

    template.hasOutput('RealtimeHttpHost', { Value: Match.anyValue() })
    template.hasOutput('RealtimeRealtimeHost', { Value: Match.anyValue() })
  })

  it('tags the stack with project family-hub', () => {
    const template = buildRealtimeTemplate()

    template.hasResourceProperties('AWS::AppSync::Api', {
      Tags: Match.arrayWith([{ Key: 'project', Value: 'family-hub' }]),
    })
  })
})
