import { Match } from 'aws-cdk-lib/assertions'
import { describe, expect, it } from 'vitest'
import { buildWebApp } from './support/build-web-app'

describe('F21 web stack bucket', () => {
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

  it('keeps the bucket and the distribution under their existing logical ids', () => {
    const { template } = buildWebApp()

    expect(Object.keys(template.findResources('AWS::S3::Bucket'))).toEqual(['WebBucket12880F5B'])
    expect(Object.keys(template.findResources('AWS::CloudFront::Distribution'))).toEqual([
      'Distribution830FAC52',
    ])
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
