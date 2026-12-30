import path from 'node:path'
import { CfnOutput, Duration, RemovalPolicy, Stack, type StackProps } from 'aws-cdk-lib'
import {
  AllowedMethods,
  CachePolicy,
  Distribution,
  Function as CloudFrontFunction,
  FunctionCode,
  FunctionEventType,
  FunctionRuntime,
  HeadersFrameOption,
  HeadersReferrerPolicy,
  HttpVersion,
  PriceClass,
  ResponseHeadersPolicy,
  ViewerProtocolPolicy,
} from 'aws-cdk-lib/aws-cloudfront'
import { S3BucketOrigin } from 'aws-cdk-lib/aws-cloudfront-origins'
import { BlockPublicAccess, Bucket, BucketEncryption } from 'aws-cdk-lib/aws-s3'
import { NagSuppressions } from 'cdk-nag'
import type { Construct } from 'constructs'
import type { StageConfig, StageName } from '../config/stages'
import {
  CONTENT_SECURITY_POLICY,
  HSTS_MAX_AGE_SECONDS,
  PERMISSIONS_POLICY,
} from '../config/web-security'

export interface WebStackProps extends StackProps {
  stage: StageName
  config: StageConfig
}

const DEFAULT_DOMAIN_REASON =
  'The distribution uses the default CloudFront domain. No custom domain or certificate exists yet. See docs/adr/0002-cdk-nag-suppressions-web.md.'

export class WebStack extends Stack {
  constructor(scope: Construct, id: string, props: WebStackProps) {
    super(scope, id, props)

    const bucket = this.createBucket()
    const distribution = this.createDistribution(bucket)
    this.suppressDefaultDomainFindings(bucket, distribution)

    new CfnOutput(this, 'WebOrigin', { value: `https://${distribution.distributionDomainName}` })
    new CfnOutput(this, 'WebBucketName', { value: bucket.bucketName })
  }

  private createBucket(): Bucket {
    return new Bucket(this, 'WebBucket', {
      blockPublicAccess: BlockPublicAccess.BLOCK_ALL,
      enforceSSL: true,
      encryption: BucketEncryption.S3_MANAGED,
      removalPolicy: RemovalPolicy.RETAIN,
    })
  }

  private createDistribution(bucket: Bucket): Distribution {
    const spaRewrite = new CloudFrontFunction(this, 'SpaRewrite', {
      code: FunctionCode.fromFile({ filePath: path.join(import.meta.dirname, 'spa-rewrite.js') }),
      runtime: FunctionRuntime.JS_2_0,
    })
    return new Distribution(this, 'Distribution', {
      defaultRootObject: 'index.html',
      httpVersion: HttpVersion.HTTP2_AND_3,
      priceClass: PriceClass.PRICE_CLASS_100,
      defaultBehavior: {
        origin: S3BucketOrigin.withOriginAccessControl(bucket),
        viewerProtocolPolicy: ViewerProtocolPolicy.REDIRECT_TO_HTTPS,
        allowedMethods: AllowedMethods.ALLOW_GET_HEAD,
        cachePolicy: CachePolicy.CACHING_OPTIMIZED,
        responseHeadersPolicy: this.createResponseHeadersPolicy(),
        functionAssociations: [
          { function: spaRewrite, eventType: FunctionEventType.VIEWER_REQUEST },
        ],
      },
    })
  }

  private createResponseHeadersPolicy(): ResponseHeadersPolicy {
    return new ResponseHeadersPolicy(this, 'SecurityHeaders', {
      securityHeadersBehavior: {
        strictTransportSecurity: {
          accessControlMaxAge: Duration.seconds(HSTS_MAX_AGE_SECONDS),
          includeSubdomains: true,
          override: true,
        },
        contentTypeOptions: { override: true },
        frameOptions: { frameOption: HeadersFrameOption.DENY, override: true },
        referrerPolicy: {
          referrerPolicy: HeadersReferrerPolicy.STRICT_ORIGIN_WHEN_CROSS_ORIGIN,
          override: true,
        },
        contentSecurityPolicy: { contentSecurityPolicy: CONTENT_SECURITY_POLICY, override: true },
      },
      customHeadersBehavior: {
        customHeaders: [
          { header: 'Permissions-Policy', value: PERMISSIONS_POLICY, override: true },
        ],
      },
    })
  }

  private suppressDefaultDomainFindings(bucket: Bucket, distribution: Distribution): void {
    NagSuppressions.addResourceSuppressions(distribution, [
      { id: 'AwsSolutions-CFR1', reason: 'No geo restriction: the household members travel.' },
      {
        id: 'AwsSolutions-CFR2',
        reason: 'No WAF: it bills by the hour. See docs/adr/0002-cdk-nag-suppressions-web.md.',
      },
      {
        id: 'AwsSolutions-CFR3',
        reason:
          'No access logs: no logging bucket yet. See docs/adr/0002-cdk-nag-suppressions-web.md.',
      },
      { id: 'AwsSolutions-CFR4', reason: DEFAULT_DOMAIN_REASON },
    ])
    NagSuppressions.addResourceSuppressions(bucket, [
      {
        id: 'AwsSolutions-S1',
        reason:
          'No server access logs: no logging bucket yet. See docs/adr/0002-cdk-nag-suppressions-web.md.',
      },
    ])
  }
}
