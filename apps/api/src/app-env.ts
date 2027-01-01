import type { Session } from '@family-hub/core'

export interface AppEnv {
  Variables: {
    requestId: string
    session?: Session
    errorCode?: string
    errorCause?: string
  }
}
