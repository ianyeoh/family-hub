import { z } from 'zod'

const nonEmpty = z.string().min(1)

const AuditEnvSchema = z.object({
  FH_TABLE_NAME: nonEmpty,
  AWS_REGION: nonEmpty,
})

export interface AuditConfig {
  tableName: string
  region: string
}

export function loadAuditConfig(env: Record<string, string | undefined>): AuditConfig {
  const result = AuditEnvSchema.safeParse(env)
  if (!result.success) {
    const names = new Set(result.error.issues.map((issue) => String(issue.path[0])))
    throw new Error(`Missing or invalid environment variables: ${[...names].join(', ')}`)
  }
  return { tableName: result.data.FH_TABLE_NAME, region: result.data.AWS_REGION }
}
