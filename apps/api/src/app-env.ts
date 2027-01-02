import type { Session } from '@family-hub/core'

export interface AppEnv {
  Variables: {
    requestId: string
    session?: Session
    username?: string
    errorCode?: string
    errorCause?: string
    errorOperation?: string
    errorDocId?: string
    errorStack?: string
  }
}
