import { z } from 'zod'

const nonEmpty = z.string().min(1)

const CleanupEnvSchema = z.object({
  FH_TABLE_NAME: nonEmpty,
  FH_USER_POOL_ID: nonEmpty,
  AWS_REGION: nonEmpty,
})

export interface CleanupConfig {
  tableName: string
  userPoolId: string
  region: string
}

export function loadCleanupConfig(env: Record<string, string | undefined>): CleanupConfig {
  const result = CleanupEnvSchema.safeParse(env)
  if (!result.success) {
    const names = new Set(result.error.issues.map((issue) => String(issue.path[0])))
    throw new Error(`Missing or invalid environment variables: ${[...names].join(', ')}`)
  }
  return {
    tableName: result.data.FH_TABLE_NAME,
    userPoolId: result.data.FH_USER_POOL_ID,
    region: result.data.AWS_REGION,
  }
}
