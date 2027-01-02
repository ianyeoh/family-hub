import { z } from 'zod'

const nonEmpty = z.string().min(1)

const DailySnapshotsEnvSchema = z.object({
  FH_TABLE_NAME: nonEmpty,
  FH_JOBS_QUEUE_URL: nonEmpty,
  AWS_REGION: nonEmpty,
})

export interface DailySnapshotsConfig {
  tableName: string
  jobsQueueUrl: string
  region: string
}

export function loadDailySnapshotsConfig(
  env: Record<string, string | undefined>,
): DailySnapshotsConfig {
  const result = DailySnapshotsEnvSchema.safeParse(env)
  if (!result.success) {
    const names = new Set(result.error.issues.map((issue) => String(issue.path[0])))
    throw new Error(`Missing or invalid environment variables: ${[...names].join(', ')}`)
  }
  return {
    tableName: result.data.FH_TABLE_NAME,
    jobsQueueUrl: result.data.FH_JOBS_QUEUE_URL,
    region: result.data.AWS_REGION,
  }
}
