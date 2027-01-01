import { t } from '@family-hub/core'

export function BrandMark(): React.JSX.Element {
  return (
    <div className="auth-brand">
      <span className="auth-brand-icon" aria-hidden="true">
        <svg
          viewBox="0 0 24 24"
          width="24"
          height="24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.75"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1z" />
          <path d="M12 17.2c-2-1.4-3-2.5-3-3.7a1.7 1.7 0 0 1 3-1 1.7 1.7 0 0 1 3 1c0 1.2-1 2.3-3 3.7z" />
        </svg>
      </span>
      <span className="auth-brand-name">{t('app.name')}</span>
    </div>
  )
}
