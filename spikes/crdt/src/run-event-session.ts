import { equalOn, finish, openSession, settle, sleep } from './session.ts'

const session = openSession('calendar')
const [one, two, three] = session.clients
const at = (offset: number) => `2027-02-01T00:00:0${offset}Z`

one.send({
  by: one.id,
  at: at(0),
  kind: 'event.add',
  eventId: 'evt1',
  event: {
    title: 'Piano',
    startUtc: '2027-03-01T09:00:00.000Z',
    endUtc: '2027-03-01T10:00:00.000Z',
  },
})
await settle(session)

const offsets = [0, 1, 2].map(() => session.clients[0].rng.int(1000))
await Promise.all([
  sleep(offsets[0]).then(() =>
    one.send({
      by: one.id,
      at: at(1),
      kind: 'event.setField',
      eventId: 'evt1',
      field: 'title',
      value: 'Title from 1',
    }),
  ),
  sleep(offsets[1]).then(() =>
    two.send({
      by: two.id,
      at: at(2),
      kind: 'event.setField',
      eventId: 'evt1',
      field: 'location',
      value: 'Room from 2',
    }),
  ),
  sleep(offsets[2]).then(() =>
    three.send({
      by: three.id,
      at: at(3),
      kind: 'event.setField',
      eventId: 'evt1',
      field: 'title',
      value: 'Title from 3',
    }),
  ),
])
await settle(session)

const events = session.clients.map((client) => client.doc.readCalendarEvents()[0])
const titles = new Set(events.map((event) => event.title))
const locationKept = events.every((event) => event.location === 'Room from 2')
const titleValid = titles.size === 1 && ['Title from 1', 'Title from 3'].includes([...titles][0])
finish('event-session', session, equalOn(session, 'calendar') && locationKept && titleValid, {
  titles: [...titles],
  locationKept,
  offsets,
})
