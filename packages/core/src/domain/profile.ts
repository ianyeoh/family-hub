import type { Colour } from './colour'
import type { MemberId } from './ids'

export interface Profile {
  memberId: MemberId
  displayName: string
  colour: Colour
  avatarKey: string | null
  hasPin: boolean
}
