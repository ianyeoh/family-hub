import { AppError } from '@family-hub/core'

export class UnknownRoleError extends AppError {
  readonly memberId: string

  constructor(memberId: string) {
    super('FORBIDDEN')
    this.name = 'UnknownRoleError'
    this.memberId = memberId
  }
}
