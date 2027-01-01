import { toConnectionId } from '@family-hub/core'
import { householdPartition, type ItemKey } from './household-key'
import { requireAuditAt, requireRemoteCalendarId } from './require-key-part'

const WINDOW_MS = 5 * 60_000

export interface SyncDueKey {
  gsi2pk: string
  gsi2sk: string
}

export function syncStateKey(
  householdId: string,
  connectionId: string,
  remoteCalendarId: string,
): ItemKey {
  const remote = encodeURIComponent(requireRemoteCalendarId(remoteCalendarId))
  return {
    pk: householdPartition(householdId),
    sk: `SYNC#${toConnectionId(connectionId)}#${remote}`,
  }
}

export function syncDueKey(
  householdId: string,
  connectionId: string,
  nextActionAt: string,
): SyncDueKey {
  const floored = Math.floor(Date.parse(requireAuditAt(nextActionAt)) / WINDOW_MS) * WINDOW_MS
  const window = new Date(floored).toISOString().replace(/\D/g, '').slice(0, 12)
  return {
    gsi2pk: `SYNCDUE#${window}`,
    gsi2sk: `${householdPartition(householdId)}#${toConnectionId(connectionId)}`,
  }
}
