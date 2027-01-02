import { TransactionCanceledException } from '@aws-sdk/client-dynamodb'
import { AppError } from '@family-hub/core'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { isTransientStoreError, retryTransient, StoreUnavailableError } from './retry-transient'

function named(name: string): Error {
  const error = new Error(`${name} detail`)
  error.name = name
  return error
}

function canceled(codes: string[]): TransactionCanceledException {
  return new TransactionCanceledException({
    message: 'canceled',
    $metadata: {},
    CancellationReasons: codes.map((Code) => ({ Code })),
  })
}

function failingThenOk(failures: number, error: Error): () => Promise<string> {
  let calls = 0
  return () => {
    calls += 1
    return calls <= failures ? Promise.reject(error) : Promise.resolve(`ok after ${String(calls)}`)
  }
}

async function settle<T>(promise: Promise<T>): Promise<PromiseSettledResult<T>> {
  const outcome = promise.then(
    (value): PromiseSettledResult<T> => ({ status: 'fulfilled', value }),
    (reason: unknown): PromiseSettledResult<T> => ({ status: 'rejected', reason }),
  )
  await vi.runAllTimersAsync()
  return await outcome
}

describe('F346 transient store errors', () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('returns the result when a transaction in progress clears on a later attempt', async () => {
    const run = failingThenOk(2, named('TransactionInProgressException'))

    const result = await settle(retryTransient('append', run))

    expect(result).toEqual({ status: 'fulfilled', value: 'ok after 3' })
  })

  it('returns the result when a throttled call clears on a later attempt', async () => {
    const run = failingThenOk(1, named('ThrottlingException'))

    const result = await settle(retryTransient('append', run))

    expect(result).toEqual({ status: 'fulfilled', value: 'ok after 2' })
  })

  it('throws a service unavailable error naming the cause and operation when every attempt fails', async () => {
    const run = vi.fn(() => Promise.reject(named('ThrottlingException')))

    const result = await settle(retryTransient('append', run))

    expect(run).toHaveBeenCalledTimes(4)
    expect(result.status).toBe('rejected')
    const error = (result as PromiseRejectedResult).reason as StoreUnavailableError
    expect(error).toBeInstanceOf(AppError)
    expect(error.code).toBe('SERVICE_UNAVAILABLE')
    expect(error.causeName).toBe('ThrottlingException')
    expect(error.operation).toBe('append')
    expect(error.details).toBeUndefined()
  })

  it('does not retry an error that is not transient', async () => {
    const run = vi.fn(() => Promise.reject(named('ValidationException')))

    const result = await settle(retryTransient('append', run))

    expect(run).toHaveBeenCalledTimes(1)
    expect(result).toMatchObject({ status: 'rejected', reason: { name: 'ValidationException' } })
  })

  it('does not retry an application error', async () => {
    const run = vi.fn(() => Promise.reject(new AppError('CONFLICT')))

    const result = await settle(retryTransient('append', run))

    expect(run).toHaveBeenCalledTimes(1)
    expect(result).toMatchObject({ status: 'rejected', reason: { code: 'CONFLICT' } })
  })

  it('waits no more than a second in total before giving up', async () => {
    const run = vi.fn(() => Promise.reject(named('TransactionInProgressException')))
    vi.spyOn(Math, 'random').mockReturnValue(0.999)
    const started = Date.now()

    await settle(retryTransient('append', run))

    expect(Date.now() - started).toBeLessThan(1000)
  })

  it('treats a transaction cancelled only by throttling as transient', () => {
    expect(isTransientStoreError(canceled(['ThrottlingError', 'None']))).toBe(true)
    expect(isTransientStoreError(canceled(['ProvisionedThroughputExceeded']))).toBe(true)
  })

  it('does not treat a transaction cancelled by a failed condition as transient', () => {
    expect(isTransientStoreError(canceled(['ConditionalCheckFailed', 'None']))).toBe(false)
    expect(isTransientStoreError(canceled(['ThrottlingError', 'ConditionalCheckFailed']))).toBe(
      false,
    )
  })
})
