import type { MemberColour } from './member-colour'
import type { MemberId } from './ids'

export interface Profile {
  memberId: MemberId
  displayName: string
  colour: MemberColour
  avatarKey: string | null
  hasPin: boolean
}
