import { RECONNECT_DELAYS_SECONDS, RECONNECT_JITTER_RATIO } from '../config/realtime-config'

const LAST_INDEX = RECONNECT_DELAYS_SECONDS.length - 1

export function reconnectDelayMs(attempt: number, random: () => number): number {
  const seconds = RECONNECT_DELAYS_SECONDS[Math.min(attempt, LAST_INDEX)] ?? 0
  return Math.round(seconds * 1000 * (1 + RECONNECT_JITTER_RATIO * random()))
}
