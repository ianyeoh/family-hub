import path from 'node:path'
import {
  CfnOutput,
  Duration,
  RemovalPolicy,
  Stack,
  type StackProps,
  Validations,
} from 'aws-cdk-lib'
import {
  AccountRecovery,
  ClientAttributes,
  FeaturePlan,
  StringAttribute,
  UserPool,
  UserPoolOperation,
  type UserPoolClient,
  UserPoolEmail,
} from 'aws-cdk-lib/aws-cognito'
import type { Construct } from 'constructs'
import type { StageName } from '../config/stages'
import { DEFAULT_LAMBDA_DIST_PATH } from './realtime-stack'
import { createPreSignUpAlarm } from './pre-sign-up-alarm'
import { createPreSignUpFunction } from './pre-sign-up-function'

export interface AuthStackProps extends StackProps {
  stage: StageName
  lambdaDistPath?: string
}

const MIN_PASSWORD_LENGTH = 12
const INVITE_ID_MAX_LENGTH = 2048

export class AuthStack extends Stack {
  readonly userPool: UserPool
  readonly webClient: UserPoolClient

  constructor(scope: Construct, id: string, props: AuthStackProps) {
    const { stage, lambdaDistPath = DEFAULT_LAMBDA_DIST_PATH, ...stackProps } = props
    super(scope, id, stackProps)

    this.userPool = new UserPool(this, 'UserPool', {
      userPoolName: `family-hub-${stage}`,
      featurePlan: FeaturePlan.ESSENTIALS,
      selfSignUpEnabled: false,
      signInAliases: { username: true, email: true },
      signInCaseSensitive: false,
      autoVerify: { email: false, phone: false },
      signInPolicy: { allowedFirstAuthFactors: { password: true } },
      passwordPolicy: {
        minLength: MIN_PASSWORD_LENGTH,
        requireLowercase: false,
        requireUppercase: false,
        requireDigits: false,
        requireSymbols: false,
        tempPasswordValidity: Duration.days(1),
      },
      customAttributes: {
        inviteId: new StringAttribute({ minLen: 1, maxLen: INVITE_ID_MAX_LENGTH, mutable: false }),
      },
      accountRecovery: AccountRecovery.NONE,
      email: UserPoolEmail.withCognito(),
      removalPolicy: RemovalPolicy.RETAIN,
      deletionProtection: true,
    })

    const preSignUp = createPreSignUpFunction(this, {
      stage,
      codePath: path.join(lambdaDistPath, 'pre-sign-up'),
    })
    this.userPool.addTrigger(UserPoolOperation.PRE_SIGN_UP, preSignUp.function)
    preSignUp.grantPoolAccess(this.userPool.userPoolArn)
    createPreSignUpAlarm(this, { stage, logGroup: preSignUp.function.logGroup })

    this.webClient = this.userPool.addClient('WebClient', {
      userPoolClientName: 'web',
      generateSecret: false,
      disableOAuth: true,
      authFlows: { user: true },
      accessTokenValidity: Duration.hours(1),
      idTokenValidity: Duration.hours(1),
      refreshTokenValidity: Duration.days(30),
      refreshTokenRotationGracePeriod: Duration.seconds(10),
      readAttributes: new ClientAttributes().withStandardAttributes({
        email: true,
        emailVerified: true,
        fullname: true,
      }),
      writeAttributes: new ClientAttributes().withStandardAttributes({
        email: true,
        fullname: true,
      }),
      authSessionValidity: Duration.minutes(5),
      preventUserExistenceErrors: true,
      enableTokenRevocation: true,
    })

    new CfnOutput(this, 'UserPoolId', { value: this.userPool.userPoolId })
    new CfnOutput(this, 'UserPoolClientId', { value: this.webClient.userPoolClientId })
    new CfnOutput(this, 'UserPoolArn', { value: this.userPool.userPoolArn })

    this.acknowledgeFindings()
  }

  private acknowledgeFindings(): void {
    const adr = 'See docs/adr/0020-cdk-nag-suppressions-auth.md.'
    Validations.of(this.userPool).acknowledge(
      { id: 'AwsSolutions-COG1', reason: `Length 12, no character class rules. ${adr}` },
      { id: 'AwsSolutions-COG2', reason: `No MFA: password is the only factor. ${adr}` },
      { id: 'AwsSolutions-COG8', reason: `Essentials plan: Plus bills per user. ${adr}` },
    )
  }
}
