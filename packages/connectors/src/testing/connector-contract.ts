import { toConnectionId, toHouseholdId } from '@family-hub/core'
import { describe, expect, it } from 'vitest'
import type { ConnectionRef, Connector } from '../connector'
import { ConnectorError, type ConnectorErrorKind } from '../connector-error'

export interface ContractSubject {
  connector: Connector
  failNextWith: (kind: ConnectorErrorKind) => void
}

const PROVIDERS = ['google', 'apple_caldav', 'ics']
const CONNECTION: ConnectionRef = {
  householdId: toHouseholdId('hh_01HZX3K9M2Q7R8S5T6V0W1XY2A'),
  connectionId: toConnectionId('con_01HZX3K9M2Q7R8S5T6V0W1XY2A'),
}

export function runConnectorContract(name: string, create: () => ContractSubject): void {
  describe(`connector contract: ${name}`, () => {
    it('names one of the known providers', () => {
      expect(PROVIDERS).toContain(create().connector.provider)
    })

    it('lists calendars with every field set', async () => {
      const calendars = await create().connector.listCalendars(CONNECTION)

      expect(calendars.length).toBeGreaterThan(0)
      for (const calendar of calendars) {
        expect(calendar.remoteCalendarId).not.toBe('')
        expect(calendar.name).not.toBe('')
        expect(typeof calendar.readOnly).toBe('boolean')
        expect(typeof calendar.isPrimary).toBe('boolean')
        expect(calendar.tz).not.toBe('')
      }
    })

    it('lists each calendar once and at most one primary', async () => {
      const calendars = await create().connector.listCalendars(CONNECTION)

      const ids = calendars.map((calendar) => calendar.remoteCalendarId)
      expect(new Set(ids).size).toBe(ids.length)
      expect(calendars.filter((calendar) => calendar.isPrimary).length).toBeLessThanOrEqual(1)
    })

    it.each(['auth_failed', 'rate_limited', 'unavailable'] as const)(
      'reports %s through ConnectorError',
      async (kind) => {
        const subject = create()
        subject.failNextWith(kind)

        const failure = await subject.connector.listCalendars(CONNECTION).catch((e: unknown) => e)

        expect(failure).toBeInstanceOf(ConnectorError)
        expect(failure).toMatchObject({ kind })
      },
    )
  })
}
