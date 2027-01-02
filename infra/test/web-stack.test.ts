import { existsSync, readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { runInNewContext } from 'node:vm'
import { App, Validations } from 'aws-cdk-lib'
import { Match, Template } from 'aws-cdk-lib/assertions'
import { AwsSolutionsChecks } from 'cdk-nag'
import { describe, expect, it } from 'vitest'
import { getStageConfig } from '../config/stages'
import { applyAppTags } from '../lib/app-tags'
import { AuthStack } from '../lib/auth-stack'
import { buildStackName } from '../lib/stack-name'
import { WebStack } from '../lib/web-stack'

const config = getStageConfig('dev')

const API_ENDPOINT = 'https://abc123.execute-api.us-east-1.amazonaws.com'

function buildWebApp(): { app: App; stack: WebStack; template: Template } {
  const app = new App()
  applyAppTags(app, 'dev')
  const auth = new AuthStack(app, buildStackName('dev', 'Auth'), { stage: 'dev' })
  const stack = new WebStack(app, buildStackName('dev', 'Web'), {
    stage: 'dev',
    config,
    apiEndpoint: API_ENDPOINT,
    userPool: auth.userPool,
    userPoolClient: auth.webClient,
    realtimeHttpHost: 'abc123.appsync-api.us-east-1.amazonaws.com',
    realtimeRealtimeHost: 'abc123.appsync-realtime-api.us-east-1.amazonaws.com',
  })
  return { app, stack, template: Template.fromStack(stack) }
}

interface RewriteRequest {
  uri: string
}
type RewriteHandler = (event: { request: RewriteRequest }) => RewriteRequest

function isRewriteHandler(value: unknown): value is RewriteHandler {
  return typeof value === 'function'
}

function loadRewriteHandler(): RewriteHandler {
  const code = readFileSync(path.join(import.meta.dirname, '../lib/spa-rewrite.js'), 'utf8')
  const handler: unknown = runInNewContext(`${code}\n;handler`)
  if (!isRewriteHandler(handler)) throw new Error('spa-rewrite.js does not define handler')
  return handler
}

function rewrite(uri: string): string {
  return loadRewriteHandler()({ request: { uri } }).uri
}

describe('F21 web stack', () => {
  it('blocks every kind of public access on the bucket', () => {
    const { template } = buildWebApp()

    template.hasResourceProperties('AWS::S3::Bucket', {
      PublicAccessBlockConfiguration: {
        BlockPublicAcls: true,
        BlockPublicPolicy: true,
        IgnorePublicAcls: true,
        RestrictPublicBuckets: true,
      },
    })
  })

  it('lets only CloudFront read objects and denies requests that are not TLS', () => {
    const { template } = buildWebApp()

    template.hasResourceProperties('AWS::S3::BucketPolicy', {
      PolicyDocument: {
        Statement: Match.arrayWith([
          Match.objectLike({
            Effect: 'Deny',
            Action: 's3:*',
            Condition: { Bool: { 'aws:SecureTransport': 'false' } },
          }),
          Match.objectLike({
            Effect: 'Allow',
            Action: 's3:GetObject',
            Principal: { Service: 'cloudfront.amazonaws.com' },
            Condition: { StringEquals: { 'AWS:SourceArn': Match.anyValue() } },
          }),
        ]),
      },
    })
  })

  it('serves the distribution over https with origin access control on the default domain', () => {
    const { template } = buildWebApp()

    template.resourceCountIs('AWS::CloudFront::OriginAccessControl', 1)
    template.hasResourceProperties('AWS::CloudFront::Distribution', {
      DistributionConfig: Match.objectLike({
        DefaultRootObject: 'index.html',
        HttpVersion: 'http2and3',
        PriceClass: 'PriceClass_100',
        DefaultCacheBehavior: Match.objectLike({ ViewerProtocolPolicy: 'redirect-to-https' }),
      }),
    })
    template.hasResourceProperties('AWS::CloudFront::Distribution', {
      DistributionConfig: Match.objectLike({
        Aliases: Match.absent(),
        ViewerCertificate: Match.absent(),
      }),
    })
  })

  it('sends the security headers and a strict content security policy with every response', () => {
    const { template } = buildWebApp()

    template.hasResourceProperties('AWS::CloudFront::ResponseHeadersPolicy', {
      ResponseHeadersPolicyConfig: Match.objectLike({
        SecurityHeadersConfig: Match.objectLike({
          StrictTransportSecurity: Match.objectLike({
            AccessControlMaxAgeSec: 31536000,
            IncludeSubdomains: true,
            Override: true,
          }),
          ContentTypeOptions: { Override: true },
          FrameOptions: { FrameOption: 'DENY', Override: true },
          ReferrerPolicy: { ReferrerPolicy: 'no-referrer', Override: true },
          ContentSecurityPolicy: {
            ContentSecurityPolicy: Match.stringLikeRegexp("frame-ancestors 'none'"),
            Override: true,
          },
        }),
        CustomHeadersConfig: {
          Items: [
            {
              Header: 'Permissions-Policy',
              Value: 'camera=(), microphone=(), geolocation=()',
              Override: true,
            },
          ],
        },
      }),
    })
    template.hasResourceProperties('AWS::CloudFront::ResponseHeadersPolicy', {
      ResponseHeadersPolicyConfig: Match.objectLike({
        SecurityHeadersConfig: Match.objectLike({
          ContentSecurityPolicy: {
            ContentSecurityPolicy: Match.stringLikeRegexp("object-src 'none'"),
            Override: true,
          },
        }),
      }),
    })
  })

  it('retains the bucket on stack deletion and leaves the distribution deletable', () => {
    const { template } = buildWebApp()

    template.hasResource('AWS::S3::Bucket', { DeletionPolicy: 'Retain' })
    template.hasResource('AWS::CloudFront::Distribution', { DeletionPolicy: Match.absent() })
  })

  it('lets CDK generate the bucket name', () => {
    const { template } = buildWebApp()

    template.hasResourceProperties('AWS::S3::Bucket', { BucketName: Match.absent() })
  })

  it('encrypts the bucket with S3 managed keys', () => {
    const { template } = buildWebApp()

    template.hasResourceProperties('AWS::S3::Bucket', {
      BucketEncryption: {
        ServerSideEncryptionConfiguration: [
          { ServerSideEncryptionByDefault: { SSEAlgorithm: 'AES256' } },
        ],
      },
    })
  })

  it('runs the rewrite function on viewer requests with the 2.0 runtime', () => {
    const { template } = buildWebApp()

    template.hasResourceProperties('AWS::CloudFront::Function', {
      FunctionConfig: { Runtime: 'cloudfront-js-2.0' },
    })
    template.hasResourceProperties('AWS::CloudFront::Distribution', {
      DistributionConfig: Match.objectLike({
        DefaultCacheBehavior: Match.objectLike({
          FunctionAssociations: [{ EventType: 'viewer-request', FunctionARN: Match.anyValue() }],
        }),
      }),
    })
  })

  it('leaves an api path unchanged when rewriting a viewer request', () => {
    expect(rewrite('/api/x')).toBe('/api/x')
  })

  it('rewrites an app route to the index page when rewriting a viewer request', () => {
    expect(rewrite('/lists/lst_01')).toBe('/index.html')
  })

  it('keeps a file path with an extension when rewriting a viewer request', () => {
    expect(rewrite('/assets/app.js')).toBe('/assets/app.js')
  })

  it('rewrites the root path to the index page when rewriting a viewer request', () => {
    expect(rewrite('/')).toBe('/index.html')
  })

  it('creates no NAT gateway, no web ACL and no wildcard IAM action', () => {
    const { template } = buildWebApp()

    template.resourceCountIs('AWS::EC2::NatGateway', 0)
    template.resourceCountIs('AWS::WAFv2::WebACL', 0)
    const wildcardPolicies = {
      ...template.findResources('AWS::IAM::Policy', {
        Properties: { PolicyDocument: { Statement: Match.arrayWith([{ Action: '*' }]) } },
      }),
      ...template.findResources('AWS::IAM::Policy', {
        Properties: { PolicyDocument: { Statement: Match.arrayWith([{ Action: ['*'] }]) } },
      }),
    }
    expect(wildcardPolicies).toEqual({})
  })

  it('outputs the web origin and the bucket name', () => {
    const { template } = buildWebApp()

    expect(Object.keys(template.findOutputs('*')).sort()).toEqual(['WebBucketName', 'WebOrigin'])
    template.hasOutput('WebOrigin', { Value: Match.anyValue() })
    template.hasOutput('WebBucketName', { Value: Match.anyValue() })
  })

  it('carries the five app tags on the bucket', () => {
    const { template } = buildWebApp()

    template.hasResourceProperties('AWS::S3::Bucket', {
      Tags: Match.arrayWith([
        { Key: 'managed-by', Value: 'cdk' },
        { Key: 'owner', Value: 'dr-eggbot' },
        { Key: 'project', Value: 'family-hub' },
        { Key: 'repo', Value: 'ianyeoh/family-hub' },
        { Key: 'stage', Value: 'dev' },
      ]),
    })
  })

  it('has no unsuppressed cdk-nag errors', () => {
    const app = new App()
    Validations.of(app).addPlugins(new AwsSolutionsChecks(app))
    const auth = new AuthStack(app, buildStackName('dev', 'Auth'), { stage: 'dev' })
    new WebStack(app, buildStackName('dev', 'Web'), {
      stage: 'dev',
      config,
      apiEndpoint: API_ENDPOINT,
      userPool: auth.userPool,
      userPoolClient: auth.webClient,
      realtimeHttpHost: 'abc123.appsync-api.us-east-1.amazonaws.com',
      realtimeRealtimeHost: 'abc123.appsync-realtime-api.us-east-1.amazonaws.com',
    })

    expect(() => app.synth()).not.toThrow()
  })
})

const CACHING_DISABLED = '4135ea2d-6df8-44a3-9df3-4b5a84be39ad'
const ALL_VIEWER_EXCEPT_HOST_HEADER = 'b689b0a8-53d0-40ab-baf2-68738e2966ac'

function readConfigJson(app: App): unknown {
  const directory = app.synth().directory
  for (const entry of readdirSync(directory)) {
    const file = path.join(directory, entry, 'config.json')
    if (entry.startsWith('asset.') && existsSync(file)) {
      const parsed: unknown = JSON.parse(readFileSync(file, 'utf8'))
      return parsed
    }
  }
  throw new Error('config.json asset not found')
}

describe('FH-37 web stack api and runtime config', () => {
  it('adds an /api/* behaviour that does not cache and allows every method', () => {
    const { template } = buildWebApp()

    template.hasResourceProperties('AWS::CloudFront::Distribution', {
      DistributionConfig: Match.objectLike({
        CacheBehaviors: [
          Match.objectLike({
            PathPattern: '/api/*',
            CachePolicyId: CACHING_DISABLED,
            OriginRequestPolicyId: ALL_VIEWER_EXCEPT_HOST_HEADER,
            ViewerProtocolPolicy: 'https-only',
            AllowedMethods: ['GET', 'HEAD', 'OPTIONS', 'PUT', 'PATCH', 'POST', 'DELETE'],
          }),
        ],
      }),
    })
  })

  it('keeps the default behaviour cached for the app files', () => {
    const { template } = buildWebApp()

    template.hasResourceProperties('AWS::CloudFront::Distribution', {
      DistributionConfig: Match.objectLike({
        DefaultCacheBehavior: Match.objectLike({
          CachePolicyId: '658327ea-f89d-4fab-a63d-7e88639e58f6',
          AllowedMethods: ['GET', 'HEAD'],
        }),
      }),
    })
  })

  it('points the api origin at the HTTP API host over https only', () => {
    const { template } = buildWebApp()

    template.hasResourceProperties('AWS::CloudFront::Distribution', {
      DistributionConfig: Match.objectLike({
        Origins: Match.arrayWith([
          Match.objectLike({
            DomainName: 'abc123.execute-api.us-east-1.amazonaws.com',
            CustomOriginConfig: Match.objectLike({ OriginProtocolPolicy: 'https-only' }),
          }),
        ]),
      }),
    })
  })

  it('applies the security headers policy to the api behaviour', () => {
    const { template } = buildWebApp()

    template.hasResourceProperties('AWS::CloudFront::Distribution', {
      DistributionConfig: Match.objectLike({
        CacheBehaviors: [Match.objectLike({ ResponseHeadersPolicyId: Match.anyValue() })],
      }),
    })
  })

  it('allows the Cognito API in connect-src', () => {
    const { template } = buildWebApp()

    template.hasResourceProperties('AWS::CloudFront::ResponseHeadersPolicy', {
      ResponseHeadersPolicyConfig: Match.objectLike({
        SecurityHeadersConfig: Match.objectLike({
          ContentSecurityPolicy: {
            ContentSecurityPolicy: Match.stringLikeRegexp(
              'connect-src [^;]*https://cognito-idp\\.us-east-1\\.amazonaws\\.com',
            ),
            Override: true,
          },
        }),
      }),
    })
  })

  it('keeps the bucket and the distribution under their existing logical ids', () => {
    const { template } = buildWebApp()

    expect(Object.keys(template.findResources('AWS::S3::Bucket'))).toEqual(['WebBucket12880F5B'])
    expect(Object.keys(template.findResources('AWS::CloudFront::Distribution'))).toEqual([
      'Distribution830FAC52',
    ])
  })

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
    const { app } = buildWebApp()

    expect(readConfigJson(app)).toEqual({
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

  it('creates no public bucket access and no http origin', () => {
    const { template } = buildWebApp()

    for (const bucket of Object.values(template.findResources('AWS::S3::Bucket'))) {
      expect(JSON.stringify(bucket)).toContain('"BlockPublicAcls":true')
    }
    expect(JSON.stringify(template.toJSON())).not.toContain('http-only')
    expect(JSON.stringify(template.toJSON())).not.toContain('match-viewer')
  })
})
