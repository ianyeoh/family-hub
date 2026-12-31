import { App, Validations } from 'aws-cdk-lib'
import { Match, Template } from 'aws-cdk-lib/assertions'
import { AwsSolutionsChecks } from 'cdk-nag'
import { describe, expect, it } from 'vitest'
import { getStageConfig, type StageConfig } from '../config/stages'
import { applyAppTags } from '../lib/app-tags'
import { DataStack } from '../lib/data-stack'
import { buildStackName } from '../lib/stack-name'
import { resourcesOf, statementsOf } from './support/template-resources'

const config = getStageConfig('dev')
const ACCOUNT = config.account
const FIVE_TAGS = [
  { Key: 'managed-by', Value: 'cdk' },
  { Key: 'owner', Value: 'dr-eggbot' },
  { Key: 'project', Value: 'family-hub' },
  { Key: 'repo', Value: 'ianyeoh/family-hub' },
  { Key: 'stage', Value: 'dev' },
]

function buildDataStack(stageConfig: StageConfig = config): Template {
  const app = new App()
  applyAppTags(app, 'dev')
  const stack = new DataStack(app, buildStackName('dev', 'Data'), {
    stage: 'dev',
    config: stageConfig,
  })
  return Template.fromStack(stack)
}

function bucketPolicyStatements(template: Template): Record<string, unknown>[] {
  return statementsOf(template, 'AWS::S3::BucketPolicy')
}

describe('F34 data stack', () => {
  it('creates one on-demand table named family-hub-dev-main with pk and sk', () => {
    const template = buildDataStack()

    template.resourceCountIs('AWS::DynamoDB::Table', 1)
    template.hasResourceProperties('AWS::DynamoDB::Table', {
      TableName: 'family-hub-dev-main',
      BillingMode: 'PAY_PER_REQUEST',
      KeySchema: [
        { AttributeName: 'pk', KeyType: 'HASH' },
        { AttributeName: 'sk', KeyType: 'RANGE' },
      ],
    })
  })

  it('enables point-in-time recovery and deletion protection and retains the table', () => {
    const template = buildDataStack()

    template.hasResource('AWS::DynamoDB::Table', {
      Properties: {
        PointInTimeRecoverySpecification: { PointInTimeRecoveryEnabled: true },
        DeletionProtectionEnabled: true,
      },
      DeletionPolicy: 'Retain',
      UpdateReplacePolicy: 'Retain',
    })
  })

  it('defines gsi1 and gsi2 with all attributes projected', () => {
    const template = buildDataStack()

    template.hasResourceProperties('AWS::DynamoDB::Table', {
      GlobalSecondaryIndexes: [
        {
          IndexName: 'gsi1',
          KeySchema: [
            { AttributeName: 'gsi1pk', KeyType: 'HASH' },
            { AttributeName: 'gsi1sk', KeyType: 'RANGE' },
          ],
          Projection: { ProjectionType: 'ALL' },
        },
        {
          IndexName: 'gsi2',
          KeySchema: [
            { AttributeName: 'gsi2pk', KeyType: 'HASH' },
            { AttributeName: 'gsi2sk', KeyType: 'RANGE' },
          ],
          Projection: { ProjectionType: 'ALL' },
        },
      ],
    })
  })

  it('turns on the stream with new and old images and the ttl attribute', () => {
    const template = buildDataStack()

    template.hasResourceProperties('AWS::DynamoDB::Table', {
      StreamSpecification: { StreamViewType: 'NEW_AND_OLD_IMAGES' },
      TimeToLiveSpecification: { AttributeName: 'ttl', Enabled: true },
    })
  })

  it('names the two buckets with the account id', () => {
    const template = buildDataStack()

    template.resourceCountIs('AWS::S3::Bucket', 2)
    template.hasResourceProperties('AWS::S3::Bucket', {
      BucketName: `family-hub-dev-documents-${ACCOUNT}`,
    })
    template.hasResourceProperties('AWS::S3::Bucket', {
      BucketName: `family-hub-dev-exports-${ACCOUNT}`,
    })
  })

  it('blocks all public access on both buckets and enforces TLS', () => {
    const template = buildDataStack()
    const buckets = resourcesOf(template, 'AWS::S3::Bucket')

    expect(buckets).toHaveLength(2)
    for (const bucket of buckets) {
      expect(bucket.properties.PublicAccessBlockConfiguration).toEqual({
        BlockPublicAcls: true,
        BlockPublicPolicy: true,
        IgnorePublicAcls: true,
        RestrictPublicBuckets: true,
      })
      expect(bucket.properties.OwnershipControls).toEqual({
        Rules: [{ ObjectOwnership: 'BucketOwnerEnforced' }],
      })
      expect(bucket.properties.BucketEncryption).toBeDefined()
      expect(bucket.properties.VersioningConfiguration).toBeUndefined()
    }
    const denyInsecure = bucketPolicyStatements(template).filter(
      (statement) =>
        statement.Effect === 'Deny' &&
        JSON.stringify(statement.Condition) ===
          JSON.stringify({ Bool: { 'aws:SecureTransport': 'false' } }),
    )
    expect(denyInsecure).toHaveLength(2)
  })

  it('adds no Allow statement for Principal * on either bucket', () => {
    const template = buildDataStack()

    const open = bucketPolicyStatements(template).filter(
      (statement) =>
        statement.Effect === 'Allow' && JSON.stringify(statement.Principal).includes('"*"'),
    )
    expect(open).toEqual([])
  })

  it('adds no cross-account principal', () => {
    const template = buildDataStack()

    const accounts = JSON.stringify(template.toJSON()).match(/\b\d{12}\b/g) ?? []
    expect(accounts.filter((account) => account !== ACCOUNT)).toEqual([])
    template.resourceCountIs('AWS::IAM::Role', 0)
    template.resourceCountIs('AWS::IAM::User', 0)
  })

  it('retains both buckets', () => {
    const template = buildDataStack()

    for (const bucket of resourcesOf(template, 'AWS::S3::Bucket')) {
      expect(bucket.deletionPolicy).toBe('Retain')
      expect(bucket.updateReplacePolicy).toBe('Retain')
    }
  })

  it('expires objects tagged retention=daily after 30 days in the documents bucket', () => {
    const template = buildDataStack()

    template.hasResourceProperties('AWS::S3::Bucket', {
      BucketName: `family-hub-dev-documents-${ACCOUNT}`,
      LifecycleConfiguration: {
        Rules: [
          {
            Id: 'expire-daily-copies',
            Status: 'Enabled',
            ExpirationInDays: 30,
            TagFilters: [{ Key: 'retention', Value: 'daily' }],
          },
        ],
      },
    })
  })

  it('expires every object after 30 days in the exports bucket', () => {
    const template = buildDataStack()

    template.hasResourceProperties('AWS::S3::Bucket', {
      BucketName: `family-hub-dev-exports-${ACCOUNT}`,
      LifecycleConfiguration: {
        Rules: [{ Id: 'expire-exports', Status: 'Enabled', ExpirationInDays: 30 }],
      },
    })
  })

  it('allows PUT and GET from the localhost origin only when webOrigin is empty', () => {
    const template = buildDataStack()

    template.hasResourceProperties('AWS::S3::Bucket', {
      BucketName: `family-hub-dev-documents-${ACCOUNT}`,
      CorsConfiguration: {
        CorsRules: [
          {
            AllowedMethods: ['PUT', 'GET'],
            AllowedOrigins: ['https://localhost:5173'],
            AllowedHeaders: ['*'],
            MaxAge: 3000,
          },
        ],
      },
    })
  })

  it('allows PUT and GET from the localhost origin and from webOrigin when set', () => {
    const template = buildDataStack({
      ...config,
      webOrigin: 'https://d111111abcdef8.cloudfront.net',
    })

    template.hasResourceProperties('AWS::S3::Bucket', {
      BucketName: `family-hub-dev-documents-${ACCOUNT}`,
      CorsConfiguration: {
        CorsRules: [
          Match.objectLike({
            AllowedMethods: ['PUT', 'GET'],
            AllowedOrigins: ['https://localhost:5173', 'https://d111111abcdef8.cloudfront.net'],
          }),
        ],
      },
    })
  })

  it('adds no CORS rule to the exports bucket', () => {
    const template = buildDataStack()

    const exports = resourcesOf(template, 'AWS::S3::Bucket').find(
      (bucket) => bucket.properties.BucketName === `family-hub-dev-exports-${ACCOUNT}`,
    )
    expect(exports?.properties.CorsConfiguration).toBeUndefined()
  })

  it('tags every resource with the five project tags', () => {
    const template = buildDataStack()

    for (const type of ['AWS::DynamoDB::Table', 'AWS::S3::Bucket']) {
      const resources = resourcesOf(template, type)
      expect(resources.length).toBeGreaterThan(0)
      for (const resource of resources) {
        expect(resource.properties.Tags).toEqual(FIVE_TAGS)
      }
    }
  })

  it('outputs TableName and DocumentsBucketName', () => {
    const template = buildDataStack()

    expect(Object.keys(template.findOutputs('*')).sort()).toEqual([
      'DocumentsBucketName',
      'TableName',
    ])
    template.hasOutput('TableName', { Value: Match.anyValue() })
    template.hasOutput('DocumentsBucketName', { Value: Match.anyValue() })
  })

  it('has no customer key, provisioned capacity, Lambda or IAM resource', () => {
    const template = buildDataStack()

    template.resourceCountIs('AWS::KMS::Key', 0)
    template.resourceCountIs('AWS::Lambda::Function', 0)
    template.resourceCountIs('AWS::IAM::Role', 0)
    expect(JSON.stringify(template.toJSON())).not.toContain('ProvisionedThroughput')
  })

  it('has no unsuppressed cdk-nag errors', () => {
    const app = new App()
    Validations.of(app).addPlugins(new AwsSolutionsChecks(app))
    new DataStack(app, buildStackName('dev', 'Data'), { stage: 'dev', config })

    expect(() => app.synth()).not.toThrow()
  })
})
