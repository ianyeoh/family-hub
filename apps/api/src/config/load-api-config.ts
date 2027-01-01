import { z } from 'zod'

const nonEmpty = z.string().min(1)
const parameterPrefix = z.string().regex(/^\/[A-Za-z0-9_.-]+(\/[A-Za-z0-9_.-]+)*$/)

const ApiEnvSchema = z.object({
  FH_STAGE: z.enum(['dev', 'prod']),
  FH_REGION: nonEmpty,
  FH_TABLE_NAME: nonEmpty,
  FH_DOCUMENTS_BUCKET: nonEmpty,
  FH_USER_POOL_ID: nonEmpty,
  FH_USER_POOL_CLIENT_ID: nonEmpty,
  FH_WEB_ORIGIN: z.string(),
  FH_LOG_LEVEL: z.enum(['debug', 'info', 'warn', 'error']),
  FH_JOBS_QUEUE_URL: nonEmpty,
  FH_REALTIME_HTTP_ENDPOINT: nonEmpty,
  FH_CONNECTION_PARAM_PREFIX: parameterPrefix,
})

const WorkerEnvSchema = z.object({
  FH_TABLE_NAME: nonEmpty,
  FH_JOBS_QUEUE_URL: nonEmpty,
  FH_REALTIME_HTTP_ENDPOINT: nonEmpty,
  FH_DOCUMENTS_BUCKET: nonEmpty,
  AWS_REGION: nonEmpty,
})

const ProjectorEnvSchema = z.object({
  FH_TABLE_NAME: nonEmpty,
  FH_REALTIME_HTTP_ENDPOINT: nonEmpty,
  AWS_REGION: nonEmpty,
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
  jobsQueueUrl: string
  realtimeHttpEndpoint: string
  connectionParamPrefix: string
}

export interface WorkerConfig {
  tableName: string
  region: string
  jobsQueueUrl: string
  realtimeHttpEndpoint: string
  documentsBucket: string
}

export interface ProjectorConfig {
  tableName: string
  region: string
  realtimeHttpEndpoint: string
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
    jobsQueueUrl: parsed.FH_JOBS_QUEUE_URL,
    realtimeHttpEndpoint: parsed.FH_REALTIME_HTTP_ENDPOINT,
    connectionParamPrefix: parsed.FH_CONNECTION_PARAM_PREFIX,
  }
}

export function loadWorkerConfig(env: Env): WorkerConfig {
  const parsed = parseEnv(WorkerEnvSchema, env)
  return {
    tableName: parsed.FH_TABLE_NAME,
    region: parsed.AWS_REGION,
    jobsQueueUrl: parsed.FH_JOBS_QUEUE_URL,
    realtimeHttpEndpoint: parsed.FH_REALTIME_HTTP_ENDPOINT,
    documentsBucket: parsed.FH_DOCUMENTS_BUCKET,
  }
}

export function loadProjectorConfig(env: Env): ProjectorConfig {
  const parsed = parseEnv(ProjectorEnvSchema, env)
  return {
    tableName: parsed.FH_TABLE_NAME,
    region: parsed.AWS_REGION,
    realtimeHttpEndpoint: parsed.FH_REALTIME_HTTP_ENDPOINT,
  }
}

export function loadAuthorizerConfig(env: Env): AuthorizerConfig {
  const parsed = parseEnv(AuthorizerEnvSchema, env)
  return { userPoolId: parsed.FH_USER_POOL_ID, userPoolClientId: parsed.FH_USER_POOL_CLIENT_ID }
}
