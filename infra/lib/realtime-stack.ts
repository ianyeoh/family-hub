import path from 'node:path'
import { CfnOutput, Duration, Stack, type StackProps } from 'aws-cdk-lib'
import { AppSyncAuthorizationType, EventApi } from 'aws-cdk-lib/aws-appsync'
import type { ITable } from 'aws-cdk-lib/aws-dynamodb'
import { PolicyStatement, Role, ServicePrincipal } from 'aws-cdk-lib/aws-iam'
import { Architecture, Code, Function as LambdaFunction, Runtime } from 'aws-cdk-lib/aws-lambda'
import { LogGroup, RetentionDays } from 'aws-cdk-lib/aws-logs'
import type { Construct } from 'constructs'
import type { StageName } from '../config/stages'

export const DEFAULT_LAMBDA_DIST_PATH = path.join(import.meta.dirname, '../../apps/api/dist')

export interface RealtimeStackProps extends StackProps {
  stage: StageName
  table: ITable
  userPoolId: string
  userPoolClientId: string
  lambdaDistPath?: string
}

const AUTHORIZER_MEMORY_MB = 256
const AUTHORIZER_TIMEOUT_SECONDS = 5
const AUTHORIZER_CACHE_SECONDS = 60
const HOUSEHOLD_NAMESPACE = 'household'
const MEMBERSHIP_INDEX = 'gsi1'

export class RealtimeStack extends Stack {
  readonly eventApi: EventApi

  constructor(scope: Construct, id: string, props: RealtimeStackProps) {
    const { stage, table, userPoolId, userPoolClientId, lambdaDistPath, ...stackProps } = props
    super(scope, id, stackProps)

    const authorizer = this.createAuthorizer({
      stage,
      table,
      userPoolId,
      userPoolClientId,
      codePath: path.join(lambdaDistPath ?? DEFAULT_LAMBDA_DIST_PATH, 'realtime-authorizer'),
    })
    this.eventApi = this.createEventApi(stage, authorizer)
    this.eventApi.addChannelNamespace(HOUSEHOLD_NAMESPACE, {
      channelNamespaceName: HOUSEHOLD_NAMESPACE,
      authorizationConfig: {
        publishAuthModeTypes: [AppSyncAuthorizationType.LAMBDA, AppSyncAuthorizationType.IAM],
        subscribeAuthModeTypes: [AppSyncAuthorizationType.LAMBDA],
      },
    })

    new CfnOutput(this, 'RealtimeHttpHost', { value: this.eventApi.httpDns })
    new CfnOutput(this, 'RealtimeRealtimeHost', { value: this.eventApi.realtimeDns })
  }

  get apiId(): string {
    return this.eventApi.apiId
  }

  get apiArn(): string {
    return this.eventApi.apiArn
  }

  private createAuthorizer(options: {
    stage: StageName
    table: ITable
    userPoolId: string
    userPoolClientId: string
    codePath: string
  }): LambdaFunction {
    const { stage, table, userPoolId, userPoolClientId, codePath } = options
    const name = `family-hub-${stage}-realtime-authorizer`
    const logGroup = new LogGroup(this, 'AuthorizerLogGroup', {
      logGroupName: `/aws/lambda/${name}`,
      retention: RetentionDays.ONE_MONTH,
    })
    const role = new Role(this, 'AuthorizerRole', {
      assumedBy: new ServicePrincipal('lambda.amazonaws.com'),
    })
    logGroup.grantWrite(role)
    role.addToPolicy(
      new PolicyStatement({
        actions: ['dynamodb:Query'],
        resources: [`${table.tableArn}/index/${MEMBERSHIP_INDEX}`],
      }),
    )
    return new LambdaFunction(this, 'Authorizer', {
      functionName: name,
      runtime: Runtime.NODEJS_26_X,
      architecture: Architecture.ARM_64,
      handler: 'index.handler',
      code: Code.fromAsset(codePath),
      memorySize: AUTHORIZER_MEMORY_MB,
      timeout: Duration.seconds(AUTHORIZER_TIMEOUT_SECONDS),
      role,
      logGroup,
      environment: {
        FH_STAGE: stage,
        FH_TABLE_NAME: table.tableName,
        FH_USER_POOL_ID: userPoolId,
        FH_USER_POOL_CLIENT_ID: userPoolClientId,
        FH_LOG_LEVEL: 'info',
      },
    })
  }

  private createEventApi(stage: StageName, authorizer: LambdaFunction): EventApi {
    return new EventApi(this, 'EventApi', {
      apiName: `family-hub-${stage}-events`,
      authorizationConfig: {
        authProviders: [
          {
            authorizationType: AppSyncAuthorizationType.LAMBDA,
            lambdaAuthorizerConfig: {
              handler: authorizer,
              resultsCacheTtl: Duration.seconds(AUTHORIZER_CACHE_SECONDS),
            },
          },
          { authorizationType: AppSyncAuthorizationType.IAM },
        ],
        connectionAuthModeTypes: [AppSyncAuthorizationType.LAMBDA],
        defaultPublishAuthModeTypes: [
          AppSyncAuthorizationType.LAMBDA,
          AppSyncAuthorizationType.IAM,
        ],
        defaultSubscribeAuthModeTypes: [AppSyncAuthorizationType.LAMBDA],
      },
    })
  }
}
