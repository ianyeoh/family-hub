import type { MemberId } from './ids'

export interface Profile {
  memberId: MemberId
  displayName: string
  colour: string
  avatarKey: string | null
  hasPin: boolean
}
