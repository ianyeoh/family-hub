import type { Connector, RemoteCalendar } from '../connector'
import { ConnectorError, type ConnectorErrorKind } from '../connector-error'

export interface FakeConnector extends Connector {
  failNextWith: (kind: ConnectorErrorKind | null) => void
}

export const FAKE_CALENDARS: RemoteCalendar[] = [
  {
    remoteCalendarId: 'home',
    name: 'Home',
    readOnly: false,
    isPrimary: true,
    tz: 'Europe/Berlin',
  },
  {
    remoteCalendarId: 'school',
    name: 'School',
    readOnly: true,
    isPrimary: false,
    tz: 'UTC',
  },
]

export function createFakeConnector(): FakeConnector {
  let failure: ConnectorErrorKind | null = null
  const connector: FakeConnector = {
    provider: 'apple_caldav',
    failNextWith: (kind) => {
      failure = kind
    },
    listCalendars: () => {
      if (failure === null) return Promise.resolve(FAKE_CALENDARS.map((c) => ({ ...c })))
      const kind = failure
      failure = null
      return Promise.reject(new ConnectorError(kind))
    },
  }
  return connector
}
