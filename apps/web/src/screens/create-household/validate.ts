import { DISPLAY_NAME_MAX, HOUSEHOLD_NAME_MAX, t } from '@family-hub/core'

export type FormErrors = { name: string | null; displayName: string | null }

function outOfRange(value: string, max: number): boolean {
  const length = Array.from(value.trim()).length
  return length < 1 || length > max
}

export function validate(name: string, displayName: string): FormErrors {
  return {
    name: outOfRange(name, HOUSEHOLD_NAME_MAX) ? t('household.householdNameInvalid') : null,
    displayName: outOfRange(displayName, DISPLAY_NAME_MAX) ? t('household.yourNameInvalid') : null,
  }
}

export function hasErrors(errors: FormErrors): boolean {
  return errors.name !== null || errors.displayName !== null
}
