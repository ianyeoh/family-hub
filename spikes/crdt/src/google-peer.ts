import type {
  CalendarEventRecord,
  DocumentChange,
  EventField,
  EventOverride,
  SharedDocument,
} from './shared-document.ts'

export interface GoogleInstance {
  originalStartTime: string
  status: 'confirmed' | 'cancelled'
  start?: { dateTime: string }
  end?: { dateTime: string }
}

export interface GoogleEvent {
  id: string
  summary: string
  location: string
  description: string
  start: { dateTime: string; timeZone: string }
  end: { dateTime: string; timeZone: string }
  recurrence: string[]
  instances: GoogleInstance[]
}

export interface RemoteProjection {
  title: string
  location: string
  notes: string
  startUtc: string
  endUtc: string
  tz: string
  rrule: string
  exdates: string[]
  overrides: Record<string, EventOverride>
}

export const SYNCED_FIELDS: EventField[] = [
  'title',
  'location',
  'notes',
  'startUtc',
  'endUtc',
  'tz',
  'rrule',
]

export function project(google: GoogleEvent): RemoteProjection {
  const overrides: Record<string, EventOverride> = {}
  const exdates: string[] = []
  for (const instance of google.instances) {
    if (instance.status === 'cancelled') exdates.push(instance.originalStartTime)
    else if (instance.start && instance.end) {
      overrides[instance.originalStartTime] = {
        startUtc: instance.start.dateTime,
        endUtc: instance.end.dateTime,
      }
    }
  }
  return {
    title: google.summary,
    location: google.location,
    notes: google.description,
    startUtc: google.start.dateTime,
    endUtc: google.end.dateTime,
    tz: google.start.timeZone,
    rrule: (google.recurrence[0] ?? '').replace(/^RRULE:/, ''),
    exdates: exdates.sort(),
    overrides,
  }
}

export function diff(
  eventId: string,
  base: RemoteProjection | null,
  remote: RemoteProjection,
  stamp: { by: string; at: string },
): DocumentChange[] {
  if (base === null) {
    const { exdates, overrides, ...fields } = remote
    return [
      { ...stamp, kind: 'event.add', eventId, event: { ...fields } },
      ...exdates.map((key): DocumentChange => ({
        ...stamp,
        kind: 'event.addExdate',
        eventId,
        key,
      })),
      ...Object.entries(overrides).map(([key, value]): DocumentChange => ({
        ...stamp,
        kind: 'event.setOverride',
        eventId,
        key,
        fields: value,
      })),
    ]
  }
  const changes: DocumentChange[] = []
  for (const field of SYNCED_FIELDS) {
    const key = field as keyof RemoteProjection
    if (remote[key] !== base[key]) {
      changes.push({
        ...stamp,
        kind: 'event.setField',
        eventId,
        field,
        value: remote[key] as string,
      })
    }
  }
  for (const key of remote.exdates) {
    if (!base.exdates.includes(key))
      changes.push({ ...stamp, kind: 'event.addExdate', eventId, key })
  }
  for (const [key, fields] of Object.entries(remote.overrides)) {
    if (JSON.stringify(fields) !== JSON.stringify(base.overrides[key])) {
      changes.push({ ...stamp, kind: 'event.setOverride', eventId, key, fields })
    }
  }
  return changes
}

export class GooglePeer {
  readonly clientId = 'cli_worker'
  updatesProduced = 0

  constructor(
    private readonly doc: SharedDocument,
    private readonly stamp: () => string,
  ) {}

  apply(eventId: string, base: RemoteProjection | null, google: GoogleEvent): Uint8Array[] {
    const changes = diff(eventId, base, project(google), { by: this.clientId, at: this.stamp() })
    const updates = changes
      .map((change) => this.doc.applyLocalChange(change))
      .filter((update) => update.byteLength > 0)
    this.updatesProduced += updates.length
    return updates
  }
}

export function recordMatches(record: CalendarEventRecord, remote: RemoteProjection): boolean {
  return (
    SYNCED_FIELDS.every(
      (field) =>
        record[field as keyof CalendarEventRecord] === remote[field as keyof RemoteProjection],
    ) &&
    JSON.stringify(record.exdates) === JSON.stringify(remote.exdates) &&
    JSON.stringify(record.overrides) === JSON.stringify(remote.overrides)
  )
}
