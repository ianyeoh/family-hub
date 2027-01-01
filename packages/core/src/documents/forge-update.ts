import * as Y from 'yjs'

export function forgeUpdate(update: Uint8Array, tamper: (item: Y.Item) => void): Uint8Array {
  const { structs } = Y.decodeUpdate(update)
  const encoder = new Y.UpdateEncoderV1()
  const byClient = new Map<number, Y.Item[]>()
  for (const struct of structs) {
    if (!(struct instanceof Y.Item)) throw new Error('unexpected struct')
    tamper(struct)
    byClient.set(struct.id.client, [...(byClient.get(struct.id.client) ?? []), struct])
  }
  encoder.writeLen(byClient.size)
  for (const [client, items] of byClient) {
    const first = items[0]
    if (!first) throw new Error('empty client')
    encoder.writeLen(items.length)
    encoder.writeClient(client)
    encoder.writeDsClock(first.id.clock)
    for (const item of items) item.write(encoder, 0)
  }
  encoder.writeLen(0)
  return encoder.toUint8Array()
}
