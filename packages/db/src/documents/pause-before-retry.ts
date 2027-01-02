const RETRY_BASE_DELAY_MS = 10
const RETRY_JITTER_MS = 30

export function pauseBeforeRetry(attempt: number): Promise<void> {
  const delayMs = RETRY_BASE_DELAY_MS * (attempt + 1) + Math.random() * RETRY_JITTER_MS
  return new Promise((resolve) => setTimeout(resolve, delayMs))
}
