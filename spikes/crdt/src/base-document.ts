import { eventsFromJson, itemsFromJson, planChange } from './plan.ts'
import type { Path } from './plan.ts'
import type {
  CalendarEventRecord,
  DocumentChange,
  ListItemRecord,
  Scalar,
  SharedDocument,
} from './shared-document.ts'

export abstract class BaseDocument implements SharedDocument {
  protected abstract has(path: Path): boolean
  protected abstract ensureMap(path: Path): void
  protected abstract put(path: Path, value: Scalar): void
  protected abstract remove(path: Path): void
  protected abstract capture(write: () => void): Uint8Array
  protected abstract rootJson(root: 'items' | 'events'): Record<string, unknown>
  abstract applyRemoteUpdate(update: Uint8Array): void
  abstract encodeState(): Uint8Array
  abstract compact(): Uint8Array

  applyLocalChange(change: DocumentChange): Uint8Array {
    const plan = planChange(change)
    return this.capture(() => {
      if (plan.requires && !this.has(plan.requires)) return
      for (const path of plan.ensure) this.ensureMap(path)
      for (const [path, value] of plan.puts) this.put(path, value)
      for (const path of plan.removes) this.remove(path)
    })
  }

  readListItems(): ListItemRecord[] {
    return itemsFromJson(this.rootJson('items'))
  }

  readCalendarEvents(): CalendarEventRecord[] {
    return eventsFromJson(this.rootJson('events'))
  }
}
