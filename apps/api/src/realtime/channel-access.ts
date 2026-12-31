import { toChannelSegment } from '@family-hub/core'
import {
  ALL_STREAMS_SEGMENT,
  CHANNEL_NAMESPACE,
  PUBLISHABLE_STREAMS,
  REALTIME_STREAMS,
} from './realtime-config'

const SUBSCRIBABLE: readonly string[] = [...REALTIME_STREAMS, ALL_STREAMS_SEGMENT]
const PUBLISHABLE: readonly string[] = PUBLISHABLE_STREAMS

function channelPrefixOf(householdId: string): string | null {
  try {
    return `/${CHANNEL_NAMESPACE}/${toChannelSegment(householdId)}/`
  } catch {
    return null
  }
}

function isStreamOf(channel: string, householdId: string, streams: readonly string[]): boolean {
  const prefix = channelPrefixOf(householdId)
  if (prefix === null || !channel.startsWith(prefix)) return false
  return streams.includes(channel.slice(prefix.length))
}

export function canSubscribe(channel: string, householdId: string): boolean {
  return isStreamOf(channel, householdId, SUBSCRIBABLE)
}

export function canPublish(channel: string, householdId: string): boolean {
  return isStreamOf(channel, householdId, PUBLISHABLE)
}
