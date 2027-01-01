import path from 'node:path'
import { CfnOutput, Duration, Stack, type StackProps, Validations } from 'aws-cdk-lib'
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
import type { IUserPool, IUserPoolClient } from 'aws-cdk-lib/aws-cognito'
import type { ITable } from 'aws-cdk-lib/aws-dynamodb'
import { Effect, PolicyStatement, Role, ServicePrincipal } from 'aws-cdk-lib/aws-iam'
import { Architecture, Code, Function as LambdaFunction, Runtime } from 'aws-cdk-lib/aws-lambda'
import { LogGroup, RetentionDays } from 'aws-cdk-lib/aws-logs'
import type { IBucket } from 'aws-cdk-lib/aws-s3'
import { Subscription, SubscriptionProtocol, Topic } from 'aws-cdk-lib/aws-sns'
import { Queue, type IQueue } from 'aws-cdk-lib/aws-sqs'
import type { Construct } from 'constructs'
import type { StageConfig, StageName } from '../config/stages'
import { ApiAlarms } from './api-alarms'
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

const TABLE_ACTIONS = [
  'dynamodb:GetItem',
  'dynamodb:BatchGetItem',
  'dynamodb:Query',
  'dynamodb:PutItem',
  'dynamodb:UpdateItem',
  'dynamodb:DeleteItem',
  'dynamodb:BatchWriteItem',
  'dynamodb:ConditionCheckItem',
]
const INDEX_NAMES = ['gsi1', 'gsi2']
const OBJECT_ACTIONS = ['s3:GetObject', 's3:PutObject', 's3:DeleteObject']
const API_MEMORY_MB = 512
const API_TIMEOUT_SECONDS = 10
const AUTHORIZER_MEMORY_MB = 256
const AUTHORIZER_TIMEOUT_SECONDS = 5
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
    const apiFunction = this.createApiFunction({
      jobsQueue,
      stage,
      config,
      table,
      documentsBucket,
      userPool,
      userPoolClient,
      codePath: path.join(lambdaDistPath, 'api'),
    })
    createWorkerFunction(this, {
      stage,
      table,
      jobsQueue,
      realtimeHttpHost,
      realtimeApiArn,
      codePath: path.join(lambdaDistPath, 'worker'),
    })
    const authorizerFunction = this.createAuthorizerFunction({
      stage,
      userPool,
      userPoolClient,
      codePath: path.join(lambdaDistPath, 'authorizer'),
    })
    this.httpApi = this.createHttpApi({ stage, apiFunction, authorizerFunction })
    const queues: IQueue[] = [deadLetterQueue]
    new ApiAlarms(this, 'Alarms', {
      stage,
      topic: this.createAlarmTopic(stage, config.alertEmail),
      functions: [apiFunction, authorizerFunction],
      httpApiId: this.httpApi.apiId,
      queues,
      logGroup: apiFunction.logGroup,
    })

    new CfnOutput(this, 'ApiEndpoint', { value: this.httpApi.apiEndpoint })
  }

  private createAlarmTopic(stage: StageName, alertEmail: string): Topic {
    const topic = new Topic(this, 'AlarmTopic', {
      topicName: `family-hub-${stage}-alarms`,
    })
    topic.addToResourcePolicy(
      new PolicyStatement({
        effect: Effect.ALLOW,
        principals: [new ServicePrincipal('cloudwatch.amazonaws.com')],
        actions: ['sns:Publish'],
        resources: [topic.topicArn],
        conditions: {
          StringEquals: { 'aws:SourceAccount': this.account },
          ArnLike: {
            'aws:SourceArn': `arn:aws:cloudwatch:${this.region}:${this.account}:alarm:family-hub-${stage}-*`,
          },
        },
      }),
    )
    new Subscription(this, 'AlarmEmailSubscription', {
      topic,
      protocol: SubscriptionProtocol.EMAIL,
      endpoint: alertEmail,
    })
    Validations.of(topic).acknowledge({
      id: 'AwsSolutions-SNS3',
      reason:
        'No Deny on insecure transport: a Principal * statement can trip the world-accessible topic scan. See docs/adr/0025-cdk-nag-suppression-alarm-topic.md.',
    })
    return topic
  }

  private createLogGroup(id: string, name: string): LogGroup {
    return new LogGroup(this, id, {
      logGroupName: name,
      retention: RetentionDays.ONE_MONTH,
    })
  }

  private createRole(id: string, logGroup: LogGroup): Role {
    const role = new Role(this, id, { assumedBy: new ServicePrincipal('lambda.amazonaws.com') })
    logGroup.grantWrite(role)
    return role
  }

  private createApiFunction(options: {
    jobsQueue: Queue
    stage: StageName
    config: StageConfig
    table: ITable
    documentsBucket: IBucket
    userPool: IUserPool
    userPoolClient: IUserPoolClient
    codePath: string
  }): LambdaFunction {
    const { jobsQueue, stage, config, table, documentsBucket, userPool, userPoolClient, codePath } =
      options
    const name = `family-hub-${stage}-api`
    const logGroup = this.createLogGroup('ApiLogGroup', `/aws/lambda/${name}`)
    const role = this.createRole('ApiRole', logGroup)
    role.addToPolicy(
      new PolicyStatement({
        actions: TABLE_ACTIONS,
        resources: [
          table.tableArn,
          ...INDEX_NAMES.map((index) => `${table.tableArn}/index/${index}`),
        ],
      }),
    )
    role.addToPolicy(
      new PolicyStatement({
        actions: OBJECT_ACTIONS,
        resources: [documentsBucket.arnForObjects('*')],
      }),
    )
    role.addToPolicy(
      new PolicyStatement({ actions: ['s3:ListBucket'], resources: [documentsBucket.bucketArn] }),
    )
    role.addToPolicy(
      new PolicyStatement({ actions: ['sqs:SendMessage'], resources: [jobsQueue.queueArn] }),
    )
    Validations.of(role).acknowledge({
      id: 'AwsSolutions-IAM5',
      reason:
        'Object actions on the documents bucket need the object wildcard. See docs/adr/0021-cdk-nag-suppressions-api.md.',
    })
    return new LambdaFunction(this, 'ApiFunction', {
      functionName: name,
      runtime: Runtime.NODEJS_26_X,
      architecture: Architecture.ARM_64,
      handler: 'index.handler',
      code: Code.fromAsset(codePath),
      memorySize: API_MEMORY_MB,
      timeout: Duration.seconds(API_TIMEOUT_SECONDS),
      role,
      logGroup,
      environment: {
        FH_STAGE: stage,
        FH_REGION: this.region,
        FH_TABLE_NAME: table.tableName,
        FH_DOCUMENTS_BUCKET: documentsBucket.bucketName,
        FH_USER_POOL_ID: userPool.userPoolId,
        FH_USER_POOL_CLIENT_ID: userPoolClient.userPoolClientId,
        FH_WEB_ORIGIN: config.webOrigin,
        FH_LOG_LEVEL: 'info',
        FH_JOBS_QUEUE_URL: jobsQueue.queueUrl,
      },
    })
  }

  private createAuthorizerFunction(options: {
    stage: StageName
    userPool: IUserPool
    userPoolClient: IUserPoolClient
    codePath: string
  }): LambdaFunction {
    const { stage, userPool, userPoolClient, codePath } = options
    const name = `family-hub-${stage}-authorizer`
    const logGroup = this.createLogGroup('AuthorizerLogGroup', `/aws/lambda/${name}`)
    return new LambdaFunction(this, 'AuthorizerFunction', {
      functionName: name,
      runtime: Runtime.NODEJS_26_X,
      architecture: Architecture.ARM_64,
      handler: 'index.handler',
      code: Code.fromAsset(codePath),
      memorySize: AUTHORIZER_MEMORY_MB,
      timeout: Duration.seconds(AUTHORIZER_TIMEOUT_SECONDS),
      role: this.createRole('AuthorizerRole', logGroup),
      logGroup,
      environment: {
        FH_USER_POOL_ID: userPool.userPoolId,
        FH_USER_POOL_CLIENT_ID: userPoolClient.userPoolClientId,
      },
    })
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
    httpApi.addRoutes({
      path: '/api/{proxy+}',
      methods: [HttpMethod.ANY],
      integration: new HttpLambdaIntegration('ApiIntegration', apiFunction),
      authorizer: new HttpLambdaAuthorizer('Authorizer', authorizerFunction, {
        responseTypes: [HttpLambdaResponseType.SIMPLE],
        identitySource: [],
        resultsCacheTtl: Duration.seconds(0),
      }),
    })
    const accessLogs = this.createLogGroup('AccessLogGroup', `/family-hub/${stage}/api-access`)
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
