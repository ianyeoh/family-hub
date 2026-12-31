import {
  CfnOutput,
  Duration,
  RemovalPolicy,
  Stack,
  type StackProps,
  Validations,
} from 'aws-cdk-lib'
import {
  AttributeType,
  BillingMode,
  ProjectionType,
  StreamViewType,
  Table,
} from 'aws-cdk-lib/aws-dynamodb'
import {
  BlockPublicAccess,
  Bucket,
  BucketEncryption,
  HttpMethods,
  ObjectOwnership,
} from 'aws-cdk-lib/aws-s3'
import type { Construct } from 'constructs'
import type { StageConfig, StageName } from '../config/stages'

export interface DataStackProps extends StackProps {
  stage: StageName
  config: StageConfig
}

const LOCAL_WEB_ORIGIN = 'https://localhost:5173'
const RETAINED_DAYS = 30
const CORS_MAX_AGE_SECONDS = 3000

const NO_ACCESS_LOGS_REASON =
  'No server access logs: no logging bucket. See docs/adr/0018-cdk-nag-suppressions-data.md.'

export class DataStack extends Stack {
  readonly table: Table
  readonly documentsBucket: Bucket
  readonly exportsBucket: Bucket

  constructor(scope: Construct, id: string, props: DataStackProps) {
    const { stage, config, ...stackProps } = props
    super(scope, id, stackProps)

    this.table = this.createTable(stage)
    this.documentsBucket = this.createDocumentsBucket(stage, config)
    this.exportsBucket = this.createExportsBucket(stage, config)

    Validations.of(this.documentsBucket).acknowledge({
      id: 'AwsSolutions-S1',
      reason: NO_ACCESS_LOGS_REASON,
    })
    Validations.of(this.exportsBucket).acknowledge({
      id: 'AwsSolutions-S1',
      reason: NO_ACCESS_LOGS_REASON,
    })

    new CfnOutput(this, 'TableName', { value: this.table.tableName })
    new CfnOutput(this, 'DocumentsBucketName', { value: this.documentsBucket.bucketName })
  }

  private createTable(stage: StageName): Table {
    const table = new Table(this, 'MainTable', {
      tableName: `family-hub-${stage}-main`,
      partitionKey: { name: 'pk', type: AttributeType.STRING },
      sortKey: { name: 'sk', type: AttributeType.STRING },
      billingMode: BillingMode.PAY_PER_REQUEST,
      stream: StreamViewType.NEW_AND_OLD_IMAGES,
      timeToLiveAttribute: 'ttl',
      pointInTimeRecoverySpecification: { pointInTimeRecoveryEnabled: true },
      deletionProtection: true,
      removalPolicy: RemovalPolicy.RETAIN,
    })
    for (const index of ['gsi1', 'gsi2']) {
      table.addGlobalSecondaryIndex({
        indexName: index,
        partitionKey: { name: `${index}pk`, type: AttributeType.STRING },
        sortKey: { name: `${index}sk`, type: AttributeType.STRING },
        projectionType: ProjectionType.ALL,
      })
    }
    return table
  }

  private createBucket(id: string, bucketName: string): Bucket {
    return new Bucket(this, id, {
      bucketName,
      blockPublicAccess: BlockPublicAccess.BLOCK_ALL,
      encryption: BucketEncryption.S3_MANAGED,
      enforceSSL: true,
      objectOwnership: ObjectOwnership.BUCKET_OWNER_ENFORCED,
      removalPolicy: RemovalPolicy.RETAIN,
      versioned: false,
    })
  }

  private createDocumentsBucket(stage: StageName, config: StageConfig): Bucket {
    const bucket = this.createBucket(
      'DocumentsBucket',
      `family-hub-${stage}-documents-${config.account}`,
    )
    bucket.addLifecycleRule({
      id: 'expire-daily-copies',
      tagFilters: { retention: 'daily' },
      expiration: Duration.days(RETAINED_DAYS),
    })
    bucket.addCorsRule({
      allowedMethods: [HttpMethods.PUT, HttpMethods.GET],
      allowedOrigins: config.webOrigin ? [LOCAL_WEB_ORIGIN, config.webOrigin] : [LOCAL_WEB_ORIGIN],
      allowedHeaders: ['*'],
      maxAge: CORS_MAX_AGE_SECONDS,
    })
    return bucket
  }

  private createExportsBucket(stage: StageName, config: StageConfig): Bucket {
    const bucket = this.createBucket(
      'ExportsBucket',
      `family-hub-${stage}-exports-${config.account}`,
    )
    bucket.addLifecycleRule({ id: 'expire-exports', expiration: Duration.days(RETAINED_DAYS) })
    return bucket
  }
}
