import { describe, it } from 'vitest'
import { buildAuthTemplate } from './support/build-auth-template'

describe('F148 auth stack attributes', () => {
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
})
