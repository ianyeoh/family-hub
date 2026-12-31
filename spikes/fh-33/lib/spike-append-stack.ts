import { Duration, RemovalPolicy, Stack, type StackProps } from 'aws-cdk-lib'
import { Architecture, Code, Function as LambdaFunction, Runtime } from 'aws-cdk-lib/aws-lambda'
import { Effect, PolicyStatement, Role, ServicePrincipal } from 'aws-cdk-lib/aws-iam'
import { LogGroup, RetentionDays } from 'aws-cdk-lib/aws-logs'
import type { Construct } from 'constructs'

interface SpikeAppendStackProps extends StackProps {
  memorySize: number
}

export class SpikeAppendStack extends Stack {
  constructor(scope: Construct, id: string, props: SpikeAppendStackProps) {
    super(scope, id, props)
    const functionName = 'family-hub-dev-spike33-append'
    const logGroup = new LogGroup(this, 'Logs', {
      logGroupName: `/aws/lambda/${functionName}`,
      retention: RetentionDays.ONE_MONTH,
      removalPolicy: RemovalPolicy.DESTROY,
    })
    const role = new Role(this, 'Role', { assumedBy: new ServicePrincipal('lambda.amazonaws.com') })
    role.addToPolicy(
      new PolicyStatement({
        effect: Effect.ALLOW,
        actions: ['logs:CreateLogStream', 'logs:PutLogEvents'],
        resources: [logGroup.logGroupArn, `${logGroup.logGroupArn}:*`],
      }),
    )
    new LambdaFunction(this, 'Function', {
      functionName,
      runtime: Runtime.NODEJS_26_X,
      architecture: Architecture.ARM_64,
      memorySize: props.memorySize,
      timeout: Duration.seconds(30),
      handler: 'index.handler',
      code: Code.fromAsset('dist'),
      role,
      logGroup,
      environment: { FORCE_COLD: '0' },
    })
  }
}
