import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { libraries } from './factory.ts'
import { GooglePeer, diff, project, recordMatches } from './google-peer.ts'
import type { GoogleEvent } from './google-peer.ts'
import { allEqual, makeReplicas } from './test-support.ts'

const fixture = JSON.parse(
  readFileSync(new URL('../fixtures/google-event-moved-occurrence.json', import.meta.url), 'utf8'),
) as {
  eventId: string
  google: GoogleEvent
  retitled: string
}

describe('google peer', () => {
  it('writes only the fields that differ from the base', () => {
    const base = project(fixture.google)
    const changed = project({ ...fixture.google, summary: fixture.retitled })
    const changes = diff(fixture.eventId, base, changed, {
      by: 'cli_worker',
      at: '2027-01-01T00:00:00Z',
    })
    expect(changes).toMatchObject([
      { kind: 'event.setField', field: 'title', value: fixture.retitled },
    ])
  })
})

describe.each(libraries)('google peer on %s', (library) => {
  const setup = () => {
    const [hub, other, workerReplica] = makeReplicas(library, 'calendar')
    let tick = 0
    const peer = new GooglePeer(
      workerReplica.doc,
      () => `2027-01-01T00:00:${String(++tick % 60).padStart(2, '0')}Z`,
    )
    const created = peer.apply(fixture.eventId, null, fixture.google)
    for (const update of created) {
      hub.doc.applyRemoteUpdate(update)
      other.doc.applyRemoteUpdate(update)
    }
    return { hub, workerReplica, peer }
  }

  it('stores the moved occurrence under overrides and the cancelled one under exdates', () => {
    const { workerReplica } = setup()
    expect(workerReplica.doc.readCalendarEvents()[0]).toMatchObject({
      exdates: ['2027-04-19T09:00:00.000Z'],
      overrides: {
        '2027-03-29T09:00:00.000Z': {
          startUtc: '2027-03-29T10:00:00.000Z',
          endUtc: '2027-03-29T11:00:00.000Z',
        },
      },
    })
  })

  it('keeps the hub location and the google title when both change at once', () => {
    const { hub, workerReplica, peer } = setup()
    const base = project(fixture.google)
    const googleUpdates = peer.apply(fixture.eventId, base, {
      ...fixture.google,
      summary: fixture.retitled,
    })
    const hubUpdate = hub.doc.applyLocalChange({
      by: 'cli_1',
      at: '2027-01-01T00:01:00Z',
      kind: 'event.setField',
      eventId: fixture.eventId,
      field: 'location',
      value: 'Room 4',
    })
    googleUpdates.forEach((update) => hub.doc.applyRemoteUpdate(update))
    workerReplica.doc.applyRemoteUpdate(hubUpdate)
    expect(allEqual([hub.doc, workerReplica.doc], 'calendar')).toBe(true)
    expect(hub.doc.readCalendarEvents()[0]).toMatchObject({
      title: fixture.retitled,
      location: 'Room 4',
    })
  })

  it('produces no update when the same unchanged google event is applied 100 times', () => {
    const { workerReplica, peer } = setup()
    const before = peer.updatesProduced
    const stateBefore = workerReplica.doc.encodeState().byteLength
    const base = project(fixture.google)
    const counts = Array.from(
      { length: 100 },
      () => peer.apply(fixture.eventId, base, fixture.google).length,
    )
    expect(counts.every((count) => count === 0)).toBe(true)
    expect(peer.updatesProduced).toBe(before)
    expect(workerReplica.doc.encodeState().byteLength).toBe(stateBefore)
    expect(recordMatches(workerReplica.doc.readCalendarEvents()[0], base)).toBe(true)
  })
})
