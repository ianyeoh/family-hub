import { gunzipSync, gzipSync } from 'node:zlib'
import { SNAPSHOT_CHUNK_BYTES } from './config.ts'
import { pk, snapshotPrefix, snapshotSk } from './keys.ts'
import { queryAll } from './store.ts'

export function snapshotItems(state: Uint8Array, seq: number): Record<string, unknown>[] {
  const zipped = gzipSync(state)
  const items: Record<string, unknown>[] = []
  for (let offset = 0, chunk = 0; offset < zipped.length; offset += SNAPSHOT_CHUNK_BYTES, chunk++) {
    items.push({ pk, sk: snapshotSk(seq, chunk), data: zipped.subarray(offset, offset + SNAPSHOT_CHUNK_BYTES) })
  }
  return items
}

export async function readSnapshot(seq: number): Promise<{ state: Uint8Array; zippedBytes: number; chunks: number; readMs: number; gunzipMs: number }> {
  const readStart = performance.now()
  const rows = await queryAll(snapshotPrefix(seq))
  const readMs = performance.now() - readStart
  const zipped = Buffer.concat(rows.map((r) => Buffer.from(r.data as Uint8Array)))
  const gunzipStart = performance.now()
  const state = gunzipSync(zipped)
  return { state, zippedBytes: zipped.length, chunks: rows.length, readMs, gunzipMs: performance.now() - gunzipStart }
}
