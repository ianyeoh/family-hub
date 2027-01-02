import { t } from '@family-hub/core'
import type { ReactElement } from 'react'

const STEPS = 4

export function StepBar(): ReactElement {
  return (
    <div className="step-bar">
      <div className="step-bar-labels">
        <span className="step-bar-count">{t('household.step')}</span>
        <span>{t('household.stepName')}</span>
      </div>
      <div className="step-bar-track" aria-hidden="true">
        {Array.from({ length: STEPS }, (_, index) => (
          <span key={index} data-done={index === 0 ? 'true' : 'false'} />
        ))}
      </div>
    </div>
  )
}
