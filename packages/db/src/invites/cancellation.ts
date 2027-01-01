import { TransactionCanceledException } from '@aws-sdk/client-dynamodb'
import { AppError } from '@family-hub/core'

export function cancelledReasons(error: unknown): boolean[] | null {
  if (!(error instanceof TransactionCanceledException)) return null
  return (error.CancellationReasons ?? []).map((reason) => reason.Code === 'ConditionalCheckFailed')
}

export function conflictOnCancel(error: unknown): never {
  if (cancelledReasons(error) === null) throw error
  throw new AppError('INVITE_CONFLICT')
}
