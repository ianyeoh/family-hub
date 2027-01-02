import { describe, expect, it } from 'vitest'
import { readRealtimeHosts } from './realtime-hosts'

describe('realtime hosts', () => {
  it('returns both hosts when both are present', () => {
    const hosts = readRealtimeHosts({
      realtimeHttpHost: 'http.example.com',
      realtimeRealtimeHost: 'rt.example.com',
    })

    expect(hosts).toEqual({
      realtimeHttpHost: 'http.example.com',
      realtimeRealtimeHost: 'rt.example.com',
    })
  })

  it('returns null when one host is missing', () => {
    expect(readRealtimeHosts({ realtimeHttpHost: 'http.example.com' })).toBeNull()
    expect(readRealtimeHosts({ realtimeRealtimeHost: 'rt.example.com' })).toBeNull()
    expect(readRealtimeHosts({})).toBeNull()
  })
})
