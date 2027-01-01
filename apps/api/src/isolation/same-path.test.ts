import { describe, expect, it } from 'vitest'
import { samePath } from './same-path'

describe('samePath', () => {
  it('matches a path parameter', () => {
    expect(samePath('/api/docs/:docId', '/api/docs/cal')).toBe(true)
  })

  it('ignores the query string of the requested path', () => {
    expect(samePath('/api/docs/:docId/updates', '/api/docs/cal/updates?after=0')).toBe(true)
  })

  it('rejects a different path', () => {
    expect(samePath('/api/docs/:docId', '/api/docs/cal/updates')).toBe(false)
  })
})
