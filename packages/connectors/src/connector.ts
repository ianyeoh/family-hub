import type { ConnectionId, ConnectionProvider, HouseholdId, TimeZoneId } from '@family-hub/core'

export interface RemoteCalendar {
  remoteCalendarId: string
  name: string
  readOnly: boolean
  isPrimary: boolean
  tz: TimeZoneId
}

export interface ConnectionRef {
  householdId: HouseholdId
  connectionId: ConnectionId
}

export interface Connector {
  readonly provider: ConnectionProvider
  listCalendars(connection: ConnectionRef): Promise<RemoteCalendar[]>
}
