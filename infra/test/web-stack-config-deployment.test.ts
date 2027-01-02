import { Match } from 'aws-cdk-lib/assertions'
import { describe, expect, it } from 'vitest'
import { buildWebApp } from './support/build-web-app'
import { readRuntimeConfigAsset } from './support/runtime-config-asset'

describe('FH-37 web stack runtime config deployment', () => {
  it('writes config.json to the web bucket without pruning the app files', () => {
    const { template } = buildWebApp()

    template.resourceCountIs('Custom::CDKBucketDeployment', 1)
    template.hasResourceProperties('Custom::CDKBucketDeployment', {
      DestinationBucketName: Match.anyValue(),
      Prune: false,
      DistributionPaths: ['/config.json'],
    })
  })

  it('serves config.json with no-cache and keeps the deployment logs for 30 days', () => {
    const { template } = buildWebApp()

    template.hasResourceProperties('Custom::CDKBucketDeployment', {
      SystemMetadata: Match.objectLike({ 'cache-control': 'no-cache' }),
    })
    template.hasResourceProperties('AWS::Logs::LogGroup', { RetentionInDays: 30 })
    template.hasResourceProperties('AWS::Lambda::Function', {
      LoggingConfig: Match.objectLike({ LogGroup: Match.anyValue() }),
    })
  })

  it('puts the runtime config fields in config.json', () => {
    const { app, stack } = buildWebApp()

    expect(readRuntimeConfigAsset(app, stack)).toEqual({
      stage: 'dev',
      apiBaseUrl: '',
      realtimeHttpHost: 'abc123.appsync-api.us-east-1.amazonaws.com',
      realtimeRealtimeHost: 'abc123.appsync-realtime-api.us-east-1.amazonaws.com',
      region: 'us-east-1',
      cognitoDomain: '',
      cognitoUserPoolId: '<<marker:0xbaba:0>>',
      cognitoClientId: '<<marker:0xbaba:1>>',
      vapidPublicKey: '',
      signInProviders: [],
    })
  })

  it('takes the client id from the auth stack', () => {
    const { template } = buildWebApp()

    template.hasResourceProperties('Custom::CDKBucketDeployment', {
      SourceMarkers: [
        Match.objectLike({ '<<marker:0xbaba:0>>': { 'Fn::ImportValue': Match.anyValue() } }),
      ],
    })
  })
})
