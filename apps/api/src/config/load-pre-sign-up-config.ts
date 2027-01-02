import { z } from 'zod'

const nonEmpty = z.string().min(1)

const PreSignUpEnvSchema = z.object({
  FH_TABLE_NAME: nonEmpty,
  AWS_REGION: nonEmpty,
})

export interface PreSignUpConfig {
  tableName: string
  region: string
}

export function loadPreSignUpConfig(env: Record<string, string | undefined>): PreSignUpConfig {
  const result = PreSignUpEnvSchema.safeParse(env)
  if (!result.success) {
    const names = new Set(result.error.issues.map((issue) => String(issue.path[0])))
    throw new Error(`Missing or invalid environment variables: ${[...names].join(', ')}`)
  }
  return { tableName: result.data.FH_TABLE_NAME, region: result.data.AWS_REGION }
}
