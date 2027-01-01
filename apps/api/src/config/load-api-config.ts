import { z } from 'zod'

const nonEmpty = z.string().min(1)

const ApiEnvSchema = z.object({
  FH_STAGE: z.enum(['dev', 'prod']),
  FH_REGION: nonEmpty,
  FH_TABLE_NAME: nonEmpty,
  FH_DOCUMENTS_BUCKET: nonEmpty,
  FH_USER_POOL_ID: nonEmpty,
  FH_USER_POOL_CLIENT_ID: nonEmpty,
  FH_WEB_ORIGIN: z.string(),
  FH_LOG_LEVEL: z.enum(['debug', 'info', 'warn', 'error']),
})

const AuthorizerEnvSchema = z.object({
  FH_USER_POOL_ID: nonEmpty,
  FH_USER_POOL_CLIENT_ID: nonEmpty,
})

export interface ApiConfig {
  stage: 'dev' | 'prod'
  region: string
  tableName: string
  documentsBucket: string
  userPoolId: string
  userPoolClientId: string
  webOrigin: string
  logLevel: 'debug' | 'info' | 'warn' | 'error'
}

export interface AuthorizerConfig {
  userPoolId: string
  userPoolClientId: string
}

type Env = Record<string, string | undefined>

function missingNames(error: z.ZodError): string {
  const names = new Set(error.issues.map((issue) => String(issue.path[0])))
  return [...names].join(', ')
}

function parseEnv<Schema extends z.ZodType>(schema: Schema, env: Env): z.output<Schema> {
  const result = schema.safeParse(env)
  if (!result.success) {
    throw new Error(`Missing or invalid environment variables: ${missingNames(result.error)}`)
  }
  return result.data
}

export function loadApiConfig(env: Env): ApiConfig {
  const parsed = parseEnv(ApiEnvSchema, env)
  return {
    stage: parsed.FH_STAGE,
    region: parsed.FH_REGION,
    tableName: parsed.FH_TABLE_NAME,
    documentsBucket: parsed.FH_DOCUMENTS_BUCKET,
    userPoolId: parsed.FH_USER_POOL_ID,
    userPoolClientId: parsed.FH_USER_POOL_CLIENT_ID,
    webOrigin: parsed.FH_WEB_ORIGIN,
    logLevel: parsed.FH_LOG_LEVEL,
  }
}

export function loadAuthorizerConfig(env: Env): AuthorizerConfig {
  const parsed = parseEnv(AuthorizerEnvSchema, env)
  return { userPoolId: parsed.FH_USER_POOL_ID, userPoolClientId: parsed.FH_USER_POOL_CLIENT_ID }
}
