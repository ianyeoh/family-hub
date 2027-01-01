import { StageNotConfiguredError, UnknownStageError } from './stage-errors'

export const STAGE_NAMES = ['dev', 'prod'] as const

export type StageName = (typeof STAGE_NAMES)[number]

export const STAGE_LABELS: Record<StageName, string> = { dev: 'Dev', prod: 'Prod' }

export const SIGN_IN_PROVIDER_NAMES = ['google', 'apple', 'microsoft'] as const

export type SignInProviderName = (typeof SIGN_IN_PROVIDER_NAMES)[number]

export interface StageConfig {
  account: string
  region: string
  monthlyCapUsd: number
  alertEmail: string
  webOrigin: string
  logRetentionDays: number
  signInProviders: readonly SignInProviderName[]
}

const DEV_CONFIG: StageConfig = {
  account: '072583796945',
  region: 'us-east-1',
  monthlyCapUsd: 10,
  alertEmail: 'ianyeoh@amazon.com.au',
  webOrigin: '',
  logRetentionDays: 30,
  signInProviders: [],
}

export function getStageConfig(stage: string): StageConfig {
  if (stage === 'dev') return DEV_CONFIG
  if (stage === 'prod') throw new StageNotConfiguredError(stage)
  throw new UnknownStageError(stage)
}

export function parseStageName(value: unknown): StageName {
  if (value === 'dev' || value === 'prod') return value
  throw new UnknownStageError(String(value))
}
