import { App, Validations } from 'aws-cdk-lib'
import { Match, Template } from 'aws-cdk-lib/assertions'
import { AwsSolutionsChecks } from 'cdk-nag'
import { describe, expect, it } from 'vitest'
import { applyAppTags } from '../lib/app-tags'
import { AuthStack } from '../lib/auth-stack'
import { buildStackName } from '../lib/stack-name'

function buildAuthTemplate(): Template {
  const app = new App()
  applyAppTags(app, 'dev')
  const stack = new AuthStack(app, buildStackName('dev', 'Auth'), { stage: 'dev' })
  return Template.fromStack(stack)
}

describe('F36 auth stack', () => {
  it('creates the user pool family-hub-dev on the Essentials plan', () => {
    const template = buildAuthTemplate()

    template.resourceCountIs('AWS::Cognito::UserPool', 1)
    template.hasResourceProperties('AWS::Cognito::UserPool', {
      UserPoolName: 'family-hub-dev',
      UserPoolTier: 'ESSENTIALS',
    })
  })

  it('allows sign-in by username and keeps email optional', () => {
    const template = buildAuthTemplate()

    template.hasResourceProperties('AWS::Cognito::UserPool', {
      UsernameConfiguration: { CaseSensitive: false },
      AliasAttributes: ['email'],
      AutoVerifiedAttributes: [],
      UsernameAttributes: Match.absent(),
    })
  })

  it('sets a minimum password length of 12 and no character class rules', () => {
    const template = buildAuthTemplate()

    template.hasResourceProperties('AWS::Cognito::UserPool', {
      Policies: {
        PasswordPolicy: {
          MinimumLength: 12,
          RequireLowercase: false,
          RequireUppercase: false,
          RequireNumbers: false,
          RequireSymbols: false,
          TemporaryPasswordValidityDays: 1,
        },
        SignInPolicy: Match.anyValue(),
      },
    })
  })

  it('allows the password factor only', () => {
    const template = buildAuthTemplate()

    template.hasResourceProperties('AWS::Cognito::UserPool', {
      Policies: Match.objectLike({ SignInPolicy: { AllowedFirstAuthFactors: ['PASSWORD'] } }),
    })
  })

  it('turns self sign-up off', () => {
    const template = buildAuthTemplate()

    expect(JSON.stringify(template.toJSON())).not.toContain('"AllowAdminCreateUserOnly":false')
    template.hasResourceProperties('AWS::Cognito::UserPool', {
      AdminCreateUserConfig: Match.objectLike({ AllowAdminCreateUserOnly: true }),
    })
  })

  it('keeps AllowAdminCreateUserOnly true', () => {
    const template = buildAuthTemplate()

    template.hasResourceProperties('AWS::Cognito::UserPool', {
      AdminCreateUserConfig: Match.exact({ AllowAdminCreateUserOnly: true }),
    })
  })

  it('creates no identity pool', () => {
    const template = buildAuthTemplate()

    template.resourceCountIs('AWS::Cognito::IdentityPool', 0)
    template.resourceCountIs('AWS::Cognito::IdentityPoolRoleAttachment', 0)
  })

  it('retains the user pool and turns on deletion protection', () => {
    const template = buildAuthTemplate()

    template.hasResource('AWS::Cognito::UserPool', {
      DeletionPolicy: 'Retain',
      UpdateReplacePolicy: 'Retain',
      Properties: Match.objectLike({ DeletionProtection: 'ACTIVE' }),
    })
  })

  it('uses the Cognito default email sender', () => {
    const template = buildAuthTemplate()

    template.hasResourceProperties('AWS::Cognito::UserPool', {
      EmailConfiguration: { EmailSendingAccount: 'COGNITO_DEFAULT' },
      AccountRecoverySetting: { RecoveryMechanisms: [{ Name: 'admin_only', Priority: 1 }] },
    })
  })

  it('holds no identity provider, trigger, domain or literal secret', () => {
    const template = buildAuthTemplate()

    template.resourceCountIs('AWS::Cognito::UserPoolIdentityProvider', 0)
    template.resourceCountIs('AWS::Cognito::UserPoolDomain', 0)
    template.resourceCountIs('AWS::Lambda::Function', 0)
    template.resourceCountIs('AWS::SecretsManager::Secret', 0)
    template.hasResourceProperties('AWS::Cognito::UserPool', { LambdaConfig: Match.absent() })
    expect(JSON.stringify(template.toJSON())).not.toMatch(/ClientSecret|secret-/i)
  })

  it('creates the web client without a client secret and with no OAuth flows', () => {
    const template = buildAuthTemplate()

    template.resourceCountIs('AWS::Cognito::UserPoolClient', 1)
    template.hasResourceProperties('AWS::Cognito::UserPoolClient', {
      ClientName: 'web',
      GenerateSecret: false,
      AllowedOAuthFlowsUserPoolClient: false,
      ExplicitAuthFlows: ['ALLOW_USER_AUTH'],
      PreventUserExistenceErrors: 'ENABLED',
      EnableTokenRevocation: true,
      AllowedOAuthFlows: Match.absent(),
      CallbackURLs: Match.absent(),
      LogoutURLs: Match.absent(),
    })
  })

  it('sets refresh token validity to 30 days and access token validity to 1 hour', () => {
    const template = buildAuthTemplate()

    template.hasResourceProperties('AWS::Cognito::UserPoolClient', {
      RefreshTokenValidity: 43200,
      AccessTokenValidity: 60,
      IdTokenValidity: 60,
      TokenValidityUnits: { AccessToken: 'minutes', IdToken: 'minutes', RefreshToken: 'minutes' },
    })
  })

  it('turns refresh token rotation on with the shortest grace period', () => {
    const template = buildAuthTemplate()

    template.hasResourceProperties('AWS::Cognito::UserPoolClient', {
      RefreshTokenRotation: { Feature: 'ENABLED', RetryGracePeriodSeconds: 10 },
    })
  })

  it('sets the auth session validity to 5 minutes', () => {
    const template = buildAuthTemplate()

    template.hasResourceProperties('AWS::Cognito::UserPoolClient', { AuthSessionValidity: 5 })
  })

  it('defines the inviteId attribute as the only custom attribute, immutable', () => {
    const template = buildAuthTemplate()

    template.hasResourceProperties('AWS::Cognito::UserPool', {
      Schema: [
        {
          Name: 'inviteId',
          AttributeDataType: 'String',
          Mutable: false,
          StringAttributeConstraints: { MinLength: '1', MaxLength: '2048' },
        },
      ],
    })
  })

  it('reads email, email_verified and name on the web client, and not custom:inviteId', () => {
    const template = buildAuthTemplate()

    template.hasResourceProperties('AWS::Cognito::UserPoolClient', {
      ReadAttributes: ['email', 'email_verified', 'name'],
    })
  })

  it('writes email and name on the web client, and not custom:inviteId', () => {
    const template = buildAuthTemplate()

    template.hasResourceProperties('AWS::Cognito::UserPoolClient', {
      WriteAttributes: ['email', 'name'],
    })
  })

  it('outputs UserPoolId, UserPoolClientId and UserPoolArn', () => {
    const template = buildAuthTemplate()

    expect(Object.keys(template.findOutputs('*')).sort()).toEqual([
      'UserPoolArn',
      'UserPoolClientId',
      'UserPoolId',
    ])
  })

  it('carries the project tags on the user pool', () => {
    const template = buildAuthTemplate()

    template.hasResourceProperties('AWS::Cognito::UserPool', {
      UserPoolTags: {
        'managed-by': 'cdk',
        owner: 'dr-eggbot',
        project: 'family-hub',
        repo: 'ianyeoh/family-hub',
        stage: 'dev',
      },
    })
  })

  it('has no unacknowledged cdk-nag errors', () => {
    const app = new App()
    Validations.of(app).addPlugins(new AwsSolutionsChecks(app))
    new AuthStack(app, buildStackName('dev', 'Auth'), { stage: 'dev' })

    expect(() => app.synth()).not.toThrow()
  })
})
