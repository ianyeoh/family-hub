import path from 'node:path'
import {
  CfnOutput,
  Duration,
  Fn,
  RemovalPolicy,
  Stack,
  type StackProps,
  Validations,
} from 'aws-cdk-lib'
import {
  AllowedMethods,
  CachePolicy,
  OriginProtocolPolicy,
  OriginRequestPolicy,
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
import { HttpOrigin, S3BucketOrigin } from 'aws-cdk-lib/aws-cloudfront-origins'
import type { IUserPoolClient } from 'aws-cdk-lib/aws-cognito'
import { LogGroup, RetentionDays } from 'aws-cdk-lib/aws-logs'
import { BlockPublicAccess, Bucket, BucketEncryption } from 'aws-cdk-lib/aws-s3'
import { BucketDeployment, CacheControl, Source } from 'aws-cdk-lib/aws-s3-deployment'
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
  apiEndpoint: string
  userPoolClient: IUserPoolClient
}

const DEFAULT_DOMAIN_REASON =
  'The distribution uses the default CloudFront domain. No custom domain or certificate exists yet. See docs/adr/0002-cdk-nag-suppressions-web.md.'

export class WebStack extends Stack {
  constructor(scope: Construct, id: string, props: WebStackProps) {
    super(scope, id, props)
    const { stage, config, apiEndpoint, userPoolClient } = props

    const bucket = this.createBucket()
    const distribution = this.createDistribution(bucket, apiEndpoint)
    this.suppressDefaultDomainFindings(bucket, distribution)
    this.writeRuntimeConfig({ stage, config, userPoolClient, bucket, distribution })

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

  private createDistribution(bucket: Bucket, apiEndpoint: string): Distribution {
    const spaRewrite = new CloudFrontFunction(this, 'SpaRewrite', {
      code: FunctionCode.fromFile({ filePath: path.join(import.meta.dirname, 'spa-rewrite.js') }),
      runtime: FunctionRuntime.JS_2_0,
    })
    const securityHeaders = this.createResponseHeadersPolicy()
    return new Distribution(this, 'Distribution', {
      defaultRootObject: 'index.html',
      httpVersion: HttpVersion.HTTP2_AND_3,
      priceClass: PriceClass.PRICE_CLASS_100,
      defaultBehavior: {
        origin: S3BucketOrigin.withOriginAccessControl(bucket),
        viewerProtocolPolicy: ViewerProtocolPolicy.REDIRECT_TO_HTTPS,
        allowedMethods: AllowedMethods.ALLOW_GET_HEAD,
        cachePolicy: CachePolicy.CACHING_OPTIMIZED,
        responseHeadersPolicy: securityHeaders,
        functionAssociations: [
          { function: spaRewrite, eventType: FunctionEventType.VIEWER_REQUEST },
        ],
      },
      additionalBehaviors: {
        '/api/*': {
          origin: new HttpOrigin(Fn.select(2, Fn.split('/', apiEndpoint)), {
            protocolPolicy: OriginProtocolPolicy.HTTPS_ONLY,
          }),
          viewerProtocolPolicy: ViewerProtocolPolicy.HTTPS_ONLY,
          allowedMethods: AllowedMethods.ALLOW_ALL,
          cachePolicy: CachePolicy.CACHING_DISABLED,
          originRequestPolicy: OriginRequestPolicy.ALL_VIEWER_EXCEPT_HOST_HEADER,
          responseHeadersPolicy: securityHeaders,
        },
      },
    })
  }

  private writeRuntimeConfig(options: {
    stage: StageName
    config: StageConfig
    userPoolClient: IUserPoolClient
    bucket: Bucket
    distribution: Distribution
  }): void {
    const { stage, config, userPoolClient, bucket, distribution } = options
    const deployment = new BucketDeployment(this, 'RuntimeConfig', {
      destinationBucket: bucket,
      sources: [
        Source.jsonData('config.json', {
          stage,
          apiBaseUrl: '',
          realtimeHttpHost: '',
          realtimeRealtimeHost: '',
          region: config.region,
          cognitoDomain: '',
          cognitoClientId: userPoolClient.userPoolClientId,
          vapidPublicKey: '',
          signInProviders: [...config.signInProviders],
        }),
      ],
      prune: false,
      cacheControl: [CacheControl.noCache()],
      logGroup: new LogGroup(this, 'RuntimeConfigLogGroup', {
        retention: RetentionDays.ONE_MONTH,
      }),
      distribution,
      distributionPaths: ['/config.json'],
    })
    const adr = 'See docs/adr/0021-cdk-nag-suppressions-api.md.'
    const handlers = this.node.children.filter((child) =>
      child.node.id.startsWith('Custom::CDKBucketDeployment'),
    )
    for (const scope of [deployment, ...handlers]) {
      Validations.of(scope).acknowledge(
        { id: 'AwsSolutions-IAM4', reason: `CDK managed deployment role. ${adr}` },
        { id: 'AwsSolutions-IAM5', reason: `CDK deployment role uses S3 wildcards. ${adr}` },
        { id: 'AwsSolutions-L1', reason: `CDK deployment function runtime. ${adr}` },
      )
    }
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
          referrerPolicy: HeadersReferrerPolicy.NO_REFERRER,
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
    Validations.of(distribution).acknowledge(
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
    )
    Validations.of(bucket).acknowledge({
      id: 'AwsSolutions-S1',
      reason:
        'No server access logs: no logging bucket yet. See docs/adr/0002-cdk-nag-suppressions-web.md.',
    })
  }
}
