import path from 'node:path'
import { CfnOutput, Duration, Stack, type StackProps } from 'aws-cdk-lib'
import { AccessLogFormat, AccessLogField } from 'aws-cdk-lib/aws-apigateway'
import {
  HttpApi,
  HttpMethod,
  HttpStage,
  LogGroupLogDestination,
} from 'aws-cdk-lib/aws-apigatewayv2'
import {
  HttpLambdaAuthorizer,
  HttpLambdaResponseType,
} from 'aws-cdk-lib/aws-apigatewayv2-authorizers'
import { HttpLambdaIntegration } from 'aws-cdk-lib/aws-apigatewayv2-integrations'
import type { Function as LambdaFunction } from 'aws-cdk-lib/aws-lambda'
import type { IUserPool, IUserPoolClient } from 'aws-cdk-lib/aws-cognito'
import type { ITable } from 'aws-cdk-lib/aws-dynamodb'
import type { IBucket } from 'aws-cdk-lib/aws-s3'
import type { IQueue } from 'aws-cdk-lib/aws-sqs'
import type { Construct } from 'constructs'
import { API_ROUTE_KEY, MCP_ROUTE_KEYS } from '../config/mcp-routes'
import type { StageConfig, StageName } from '../config/stages'
import { ApiAlarms } from './api-alarms'
import { createAlarmTopic } from './alarm-topic'
import { createApiFunction } from './api-function'
import { createAuthorizerFunction } from './authorizer-function'
import { createCleanupFunction } from './cleanup-function'
import { createDailySnapshotsFunction } from './daily-snapshots-function'
import { createLogGroup } from './lambda-support'
import { createAuditFunction } from './audit-function'
import { createProjectorFunction } from './projector-function'
import { createJobsQueues, createWorkerFunction } from './worker-function'

export const DEFAULT_LAMBDA_DIST_PATH = path.join(import.meta.dirname, '../../apps/api/dist')

export interface ApiStackProps extends StackProps {
  stage: StageName
  config: StageConfig
  table: ITable
  documentsBucket: IBucket
  userPool: IUserPool
  userPoolClient: IUserPoolClient
  realtimeHttpHost: string
  realtimeApiArn: string
  lambdaDistPath?: string
}

const THROTTLE_RATE = 20
const THROTTLE_BURST = 40

export class ApiStack extends Stack {
  readonly httpApi: HttpApi

  constructor(scope: Construct, id: string, props: ApiStackProps) {
    const {
      stage,
      config,
      table,
      documentsBucket,
      userPool,
      userPoolClient,
      realtimeHttpHost,
      realtimeApiArn,
      ...stackProps
    } = props
    const { lambdaDistPath = DEFAULT_LAMBDA_DIST_PATH, ...rest } = stackProps
    super(scope, id, rest)

    const { jobsQueue, deadLetterQueue } = createJobsQueues(this, stage)
    const apiFunction = createApiFunction(this, {
      jobsQueue,
      stage,
      config,
      table,
      documentsBucket,
      userPool,
      userPoolClient,
      realtimeHttpHost,
      realtimeApiArn,
      codePath: path.join(lambdaDistPath, 'api'),
    })
    createWorkerFunction(this, {
      stage,
      table,
      jobsQueue,
      documentsBucket,
      realtimeHttpHost,
      realtimeApiArn,
      codePath: path.join(lambdaDistPath, 'worker'),
    })
    createDailySnapshotsFunction(this, {
      stage,
      table,
      jobsQueue,
      codePath: path.join(lambdaDistPath, 'daily-snapshots'),
    })
    const cleanupFunction = createCleanupFunction(this, {
      stage,
      table,
      userPool,
      codePath: path.join(lambdaDistPath, 'cleanup-invite-users'),
    })
    createProjectorFunction(this, {
      stage,
      table,
      deadLetterQueue,
      realtimeHttpHost,
      realtimeApiArn,
      codePath: path.join(lambdaDistPath, 'projector'),
    })
    createAuditFunction(this, { stage, table, codePath: path.join(lambdaDistPath, 'audit') })
    const authorizerFunction = createAuthorizerFunction(this, {
      stage,
      userPool,
      userPoolClient,
      codePath: path.join(lambdaDistPath, 'authorizer'),
    })
    this.httpApi = this.createHttpApi({ stage, apiFunction, authorizerFunction })
    const queues: IQueue[] = [deadLetterQueue]
    new ApiAlarms(this, 'Alarms', {
      stage,
      topic: createAlarmTopic(this, stage, config.alertEmail),
      functions: [apiFunction, authorizerFunction, cleanupFunction],
      httpApiId: this.httpApi.apiId,
      queues,
      logGroup: apiFunction.logGroup,
      cleanupLogGroup: cleanupFunction.logGroup,
    })

    new CfnOutput(this, 'ApiEndpoint', { value: this.httpApi.apiEndpoint })
  }

  private createHttpApi(options: {
    stage: StageName
    apiFunction: LambdaFunction
    authorizerFunction: LambdaFunction
  }): HttpApi {
    const { stage, apiFunction, authorizerFunction } = options
    const httpApi = new HttpApi(this, 'HttpApi', {
      apiName: `family-hub-${stage}-api`,
      createDefaultStage: false,
    })
    const integration = new HttpLambdaIntegration('ApiIntegration', apiFunction)
    const authorizer = new HttpLambdaAuthorizer('Authorizer', authorizerFunction, {
      responseTypes: [HttpLambdaResponseType.SIMPLE],
      identitySource: [],
      resultsCacheTtl: Duration.seconds(0),
    })
    const paths = [API_ROUTE_KEY, ...MCP_ROUTE_KEYS].map((key) => key.replace('ANY ', ''))
    for (const path of paths) {
      httpApi.addRoutes({ path, methods: [HttpMethod.ANY], integration, authorizer })
    }
    const accessLogs = createLogGroup(this, 'AccessLogGroup', `/family-hub/${stage}/api-access`)
    new HttpStage(this, 'DefaultStage', {
      httpApi,
      autoDeploy: true,
      throttle: { rateLimit: THROTTLE_RATE, burstLimit: THROTTLE_BURST },
      accessLogSettings: {
        destination: new LogGroupLogDestination(accessLogs),
        format: AccessLogFormat.custom(
          JSON.stringify({
            requestId: AccessLogField.contextRequestId(),
            routeKey: '$context.routeKey',
            status: AccessLogField.contextStatus(),
            responseLatency: AccessLogField.contextResponseLatency(),
          }),
        ),
      },
    })
    return httpApi
  }
}
