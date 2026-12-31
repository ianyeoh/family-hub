import { t, type SignInProvider } from '@family-hub/core'
import type { ReactElement } from 'react'
import { providerEntry } from '../../auth/sign-in-providers'

export type ProviderButtonsProps = {
  providers: readonly SignInProvider[]
  isOffline: boolean
  onProvider: (provider: SignInProvider) => void
}

export function ProviderButtons({
  providers,
  isOffline,
  onProvider,
}: ProviderButtonsProps): ReactElement | null {
  if (providers.length === 0) return null
  return (
    <div className="provider-group">
      <div className="provider-separator">
        <span>{t('auth.or')}</span>
      </div>
      {providers.map((provider) => {
        const { label, Mark } = providerEntry(provider)
        return (
          <button
            key={provider}
            type="button"
            className="provider-button"
            data-provider={provider}
            disabled={isOffline}
            onClick={() => {
              onProvider(provider)
            }}
          >
            <Mark />
            {label}
          </button>
        )
      })}
    </div>
  )
}
