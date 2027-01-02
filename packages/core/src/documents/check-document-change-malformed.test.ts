import * as Y from 'yjs'
import { describe, expect, it } from 'vitest'
import { admin, eventId, indexOf, itemId, nobody, noExisting } from '../testing/check-fixtures'
import { MEMBER_A, openCopy } from '../testing/document-copies'
import { rawChange } from '../testing/raw-document-edit'
import { checkDocumentChange } from './check-document-change'

describe('checkDocumentChange malformed updates', () => {
  it('refuses a write to the meta root', async () => {
    const doc = openCopy('cal', 'cli_a', MEMBER_A)
    const update = rawChange(doc, (raw) => {
      raw.getMap('meta').set('extra', 1)
    })

    const result = await checkDocumentChange({
      principal: admin,
      update,
      lookupOrigins: indexOf([]),
      lookupExisting: noExisting,
    })

    expect(result).toEqual({ ok: false, reason: 'invalid_document' })
  })

  it('refuses a write to an unknown root', async () => {
    const doc = openCopy('cal', 'cli_a', MEMBER_A)
    const update = rawChange(doc, (raw) => {
      raw.getMap('other').set('a', 1)
    })

    const result = await checkDocumentChange({
      principal: admin,
      update,
      lookupOrigins: indexOf([]),
      lookupExisting: noExisting,
    })

    expect(result).toEqual({ ok: false, reason: 'invalid_document' })
  })

  it('refuses an update that mixes events and list items', async () => {
    const doc = openCopy('cal', 'cli_a', MEMBER_A)
    const update = rawChange(doc, (raw) => {
      raw.transact(() => {
        raw.getMap('events').set(eventId, new Y.Map())
        raw.getMap('items').set(itemId, new Y.Map())
      })
    })

    const result = await checkDocumentChange({
      principal: admin,
      update,
      lookupOrigins: indexOf([]),
      lookupExisting: noExisting,
    })

    expect(result).toEqual({ ok: false, reason: 'invalid_document' })
  })

  it('refuses a root entry whose key is not an id', async () => {
    const doc = openCopy('cal', 'cli_a', MEMBER_A)
    const update = rawChange(doc, (raw) => {
      raw.getMap('events').set('not-an-id', new Y.Map())
    })

    const result = await checkDocumentChange({
      principal: admin,
      update,
      lookupOrigins: indexOf([]),
      lookupExisting: noExisting,
    })

    expect(result).toEqual({ ok: false, reason: 'invalid_document' })
  })

  it('refuses bytes that are not an update', async () => {
    const result = await checkDocumentChange({
      principal: admin,
      update: new Uint8Array([255, 255, 255, 255]),
      lookupOrigins: indexOf([]),
      lookupExisting: noExisting,
    })

    expect(result).toEqual({ ok: false, reason: 'invalid_document' })
  })

  it('accepts an empty update without ranges', async () => {
    const result = await checkDocumentChange({
      principal: nobody,
      update: new Uint8Array([0, 0]),
      lookupOrigins: indexOf([]),
      lookupExisting: noExisting,
    })

    expect(result).toEqual({ ok: true, newRanges: [], reassigned: [], createdIds: [] })
  })
})
