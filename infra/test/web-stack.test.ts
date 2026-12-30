import { readFileSync } from 'node:fs'
import path from 'node:path'
import { runInNewContext } from 'node:vm'
import { App, Aspects } from 'aws-cdk-lib'
import { Annotations, Match, Template } from 'aws-cdk-lib/assertions'
import { AwsSolutionsChecks } from 'cdk-nag'
import { describe, expect, it } from 'vitest'
import { getStageConfig } from '../config/stages'
import { applyAppTags } from '../lib/app-tags'
import { buildStackName } from '../lib/stack-name'
import { WebStack } from '../lib/web-stack'

const config = getStageConfig('dev')

function buildWebApp(): { app: App; stack: WebStack; template: Template } {
  const app = new App()
  applyAppTags(app, 'dev')
  const stack = new WebStack(app, buildStackName('dev', 'Web'), { stage: 'dev', config })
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

  it('serves the distribution over https with origin access control and no custom domain', () => {
    const { template } = buildWebApp()

    template.resourceCountIs('AWS::CloudFront::OriginAccessControl', 1)
    template.hasResourceProperties('AWS::CloudFront::Distribution', {
      DistributionConfig: Match.objectLike({
        DefaultRootObject: 'index.html',
        HttpVersion: 'http2and3',
        PriceClass: 'PriceClass_100',
        DefaultCacheBehavior: Match.objectLike({ ViewerProtocolPolicy: 'redirect-to-https' }),
        ViewerCertificate: Match.objectLike({ MinimumProtocolVersion: 'TLSv1.2_2021' }),
      }),
    })
    template.hasResourceProperties('AWS::CloudFront::Distribution', {
      DistributionConfig: Match.objectLike({ Aliases: Match.absent() }),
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
          ReferrerPolicy: { ReferrerPolicy: 'strict-origin-when-cross-origin', Override: true },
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
      Tags: [
        { Key: 'managed-by', Value: 'cdk' },
        { Key: 'owner', Value: 'dr-eggbot' },
        { Key: 'project', Value: 'family-hub' },
        { Key: 'repo', Value: 'ianyeoh/family-hub' },
        { Key: 'stage', Value: 'dev' },
      ],
    })
  })

  it('has no unsuppressed cdk-nag errors', () => {
    const { app, stack } = buildWebApp()
    Aspects.of(stack).add(new AwsSolutionsChecks())
    app.synth()

    const errors = Annotations.fromStack(stack).findError(
      '*',
      Match.stringLikeRegexp('AwsSolutions-.*'),
    )

    expect(errors).toEqual([])
  })
})
