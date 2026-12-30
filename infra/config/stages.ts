import { StageNotConfiguredError, UnknownStageError } from './stage-errors'

export type StageName = 'dev' | 'prod'

export interface StageConfig {
  account: string
  region: string
  monthlyCapUsd: number
  alertEmail: string
  webOrigin: string
  logRetentionDays: number
}

const DEV_CONFIG: StageConfig = {
  account: '072583796945',
  region: 'us-east-1',
  monthlyCapUsd: 10,
  alertEmail: 'ianyeoh@amazon.com.au',
  webOrigin: '',
  logRetentionDays: 30,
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
