import { CfnOutput, CfnParameter, Duration, RemovalPolicy, Stack, type StackProps } from 'aws-cdk-lib'
import {
  AppSyncAuthorizationType,
  AppSyncEventResource,
  EventApi,
} from 'aws-cdk-lib/aws-appsync'
import { Architecture, Code, Function as LambdaFunction, Runtime } from 'aws-cdk-lib/aws-lambda'
import { LogGroup, RetentionDays } from 'aws-cdk-lib/aws-logs'
import type { Construct } from 'constructs'

export class SpikeRealtimeStack extends Stack {
  constructor(scope: Construct, id: string, props: StackProps) {
    super(scope, id, props)

    const hashes = new CfnParameter(this, 'DeviceTokenHashes', { type: 'String', noEcho: true, default: '{}' })

    const fn = (name: string, dir: string, env: Record<string, string>) =>
      new LambdaFunction(this, name, {
        functionName: `family-hub-dev-spike32-${name}`,
        runtime: Runtime.NODEJS_26_X,
        architecture: Architecture.ARM_64,
        handler: 'index.handler',
        code: Code.fromAsset(`dist/${dir}`),
        timeout: Duration.seconds(name === 'harness' ? 180 : 15),
        environment: env,
        logGroup: new LogGroup(this, `${name}Logs`, { retention: RetentionDays.ONE_MONTH, removalPolicy: RemovalPolicy.DESTROY }),
      })

    const authorizer = fn('authorizer', 'spike-authorizer', { FH_SPIKE_DEVICE_TOKEN_HASHES: hashes.valueAsString })

    const api = new EventApi(this, 'Api', {
      apiName: 'family-hub-dev-spike32-events',
      authorizationConfig: {
        authProviders: [
          { authorizationType: AppSyncAuthorizationType.LAMBDA, lambdaAuthorizerConfig: { handler: authorizer, resultsCacheTtl: Duration.seconds(60) } },
          { authorizationType: AppSyncAuthorizationType.IAM },
        ],
        connectionAuthModeTypes: [AppSyncAuthorizationType.LAMBDA],
        defaultPublishAuthModeTypes: [AppSyncAuthorizationType.LAMBDA, AppSyncAuthorizationType.IAM],
        defaultSubscribeAuthModeTypes: [AppSyncAuthorizationType.LAMBDA],
      },
    })
    api.addChannelNamespace('household', { channelNamespaceName: 'household' })

    const publisher = fn('publisher', 'spike-publisher', { FH_SPIKE_HTTP_DNS: api.httpDns })
    const publisherNoPerm = fn('publisher-noperm', 'spike-publisher', { FH_SPIKE_HTTP_DNS: api.httpDns })
    api.grant(publisher, AppSyncEventResource.ofChannelNamespace('household'), 'appsync:EventPublish')
    void publisherNoPerm
    // In-region test harness (runs the delivery test from us-east-1). Same publish-only grant.
    const harness = fn('harness', 'spike-harness', { FH_SPIKE_HTTP_DNS: api.httpDns, FH_SPIKE_REALTIME_DNS: api.realtimeDns })
    api.grant(harness, AppSyncEventResource.ofChannelNamespace('household'), 'appsync:EventPublish')

    new CfnOutput(this, 'HttpDns', { value: api.httpDns })
    new CfnOutput(this, 'RealtimeDns', { value: api.realtimeDns })
    new CfnOutput(this, 'ApiId', { value: api.apiId })
  }
}
