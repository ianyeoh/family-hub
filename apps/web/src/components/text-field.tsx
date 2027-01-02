import { Input } from '@family-hub/ui'
import { CircleAlert } from 'lucide-react'
import { useId, type ReactElement, type ReactNode } from 'react'

export type TextFieldProps = {
  label: string
  value: string
  onChange: (value: string) => void
  autoComplete: string
  error: string | null
  hint?: string
  placeholder?: string
  type?: 'text' | 'password'
  trailing?: ReactNode
}

export function TextField({
  label,
  value,
  onChange,
  autoComplete,
  error,
  hint,
  placeholder,
  type = 'text',
  trailing = null,
}: TextFieldProps): ReactElement {
  const id = useId()
  const messageId = `${id}-message`
  const hasMessage = error !== null || hint !== undefined
  return (
    <div className="field">
      <label htmlFor={id} className="field-label">
        {label}
      </label>
      <div className="field-control">
        <Input
          id={id}
          type={type}
          value={value}
          placeholder={placeholder}
          autoComplete={autoComplete}
          autoCapitalize="none"
          spellCheck={false}
          aria-invalid={error === null ? undefined : true}
          aria-describedby={hasMessage ? messageId : undefined}
          onChange={(event) => {
            onChange(event.target.value)
          }}
        />
        {trailing}
      </div>
      {error === null ? null : (
        <p id={messageId} className="field-error">
          <CircleAlert aria-hidden="true" className="field-error-icon" />
          {error}
        </p>
      )}
      {error === null && hint !== undefined ? (
        <p id={messageId} className="field-hint">
          {hint}
        </p>
      ) : null}
    </div>
  )
}
