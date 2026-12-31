import { describe, expect, it } from 'vitest'
import { StageNotConfiguredError, UnknownStageError } from './stage-errors'
import { getStageConfig, parseStageName } from './stages'

describe('F15 stage config', () => {
  it('returns the dev config with the pinned account, region, cap and retention when stage is dev', () => {
    expect(getStageConfig('dev')).toEqual({
      account: '072583796945',
      region: 'us-east-1',
      monthlyCapUsd: 10,
      alertEmail: 'ianyeoh@amazon.com.au',
      webOrigin: '',
      logRetentionDays: 30,
      signInProviders: [],
    })
  })

  it('enables no federated sign-in provider when stage is dev', () => {
    expect(getStageConfig('dev').signInProviders).toEqual([])
  })

  it('throws StageNotConfiguredError with the stage in the message when stage is prod', () => {
    expect(() => getStageConfig('prod')).toThrow(StageNotConfiguredError)
    expect(() => getStageConfig('prod')).toThrow('Stage "prod" has no account yet')
  })

  it.each(['staging', ''])('throws UnknownStageError when stage is %j', (stage) => {
    expect(() => getStageConfig(stage)).toThrow(UnknownStageError)
  })

  it.each([undefined, 'staging', 3])(
    'throws UnknownStageError when the stage context is %j',
    (value) => {
      expect(() => parseStageName(value)).toThrow(UnknownStageError)
    },
  )

  it('returns the stage name when the stage context is dev', () => {
    expect(parseStageName('dev')).toBe('dev')
  })
})
