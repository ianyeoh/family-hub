export const PASSWORD_MIN_LENGTH = 12

export type NewPasswordProblem = 'tooShort' | 'mismatch'

export function checkNewPassword(password: string, repeated: string): NewPasswordProblem | null {
  if (password.length < PASSWORD_MIN_LENGTH) return 'tooShort'
  if (password !== repeated) return 'mismatch'
  return null
}
