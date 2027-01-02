import type { DbContext } from '@family-hub/db'

export interface AuditLog {
  level: 'warn' | 'error'
  code: string
  householdId?: string
  docId?: string
  seq?: number
  key?: string
}

export interface AuditDependencies {
  db: DbContext
  writeLog: (entry: AuditLog) => void
}
