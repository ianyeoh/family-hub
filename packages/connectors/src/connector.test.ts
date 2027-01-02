import { describe, expect, it } from 'vitest'
import { AppError } from '@family-hub/core'
import { ConnectorError } from './connector-error'
import { createFakeConnector } from './testing/fake-connector'
import { runConnectorContract } from './testing/connector-contract'

runConnectorContract('the fake connector', () => {
  const connector = createFakeConnector()
  return { connector, failNextWith: connector.failNextWith }
})

describe('FH-75 connector errors', () => {
  it('a connector error of kind auth_failed becomes CONNECTION_NEEDS_REAUTH', () => {
    const mapped = new ConnectorError('auth_failed').toAppError()

    expect(mapped).toBeInstanceOf(AppError)
    expect(mapped.code).toBe('CONNECTION_NEEDS_REAUTH')
  })

  it('a connector error of kind rate_limited becomes PROVIDER_RATE_LIMITED', () => {
    expect(new ConnectorError('rate_limited').toAppError().code).toBe('PROVIDER_RATE_LIMITED')
  })

  it('a connector error of kind unavailable becomes PROVIDER_ERROR', () => {
    expect(new ConnectorError('unavailable').toAppError().code).toBe('PROVIDER_ERROR')
  })

  it('keeps the kind and names the kind in the message', () => {
    const error = new ConnectorError('rate_limited')

    expect(error).toBeInstanceOf(Error)
    expect(error.kind).toBe('rate_limited')
    expect(error.message).toBe('rate_limited')
  })
})
