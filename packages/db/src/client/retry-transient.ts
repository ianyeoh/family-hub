import { TransactionCanceledException } from '@aws-sdk/client-dynamodb'
import { AppError } from '@family-hub/core'

const MAX_ATTEMPTS = 4
const BASE_DELAY_MS = 40
const MAX_DELAY_MS = 250
const TRANSIENT_NAMES = new Set([
  'TransactionInProgressException',
  'ThrottlingException',
  'ProvisionedThroughputExceededException',
  'RequestLimitExceeded',
])
const TRANSIENT_CANCEL_CODES = new Set(['ThrottlingError', 'ProvisionedThroughputExceeded', 'None'])
const NO_CANCEL_REASON = 'None'

export class StoreUnavailableError extends AppError {
  readonly causeName: string
  readonly operation: string

  constructor(operation: string, causeName: string) {
    super('SERVICE_UNAVAILABLE')
    this.name = 'StoreUnavailableError'
    this.causeName = causeName
    this.operation = operation
  }
}

function isThrottledCancellation(error: TransactionCanceledException): boolean {
  const codes = (error.CancellationReasons ?? []).map((reason) => reason.Code ?? NO_CANCEL_REASON)
  return (
    codes.some((code) => code !== NO_CANCEL_REASON) &&
    codes.every((code) => TRANSIENT_CANCEL_CODES.has(code))
  )
}

export function isTransientStoreError(error: unknown): error is Error {
  if (error instanceof TransactionCanceledException) return isThrottledCancellation(error)
  return error instanceof Error && TRANSIENT_NAMES.has(error.name)
}

function pause(attempt: number): Promise<void> {
  const ceiling = Math.min(MAX_DELAY_MS, BASE_DELAY_MS * 2 ** attempt)
  return new Promise((resolve) => setTimeout(resolve, Math.random() * ceiling))
}

export async function retryTransient<T>(operation: string, run: () => Promise<T>): Promise<T> {
  for (let attempt = 0; ; attempt += 1) {
    try {
      return await run()
    } catch (error) {
      if (!isTransientStoreError(error)) throw error
      if (attempt === MAX_ATTEMPTS - 1) throw new StoreUnavailableError(operation, error.name)
      await pause(attempt)
    }
  }
}
