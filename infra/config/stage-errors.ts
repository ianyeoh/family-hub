export class StageNotConfiguredError extends Error {
  constructor(stage: string) {
    super(`Stage "${stage}" has no account yet`)
    this.name = 'StageNotConfiguredError'
  }
}

export class UnknownStageError extends Error {
  constructor(stage: string) {
    super(`Unknown stage "${stage}"`)
    this.name = 'UnknownStageError'
  }
}
