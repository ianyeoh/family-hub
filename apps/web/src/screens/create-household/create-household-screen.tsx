import { t } from '@family-hub/core'
import { Button, MemberColourPicker, Spinner } from '@family-hub/ui'
import { ChevronDown, House } from 'lucide-react'
import { useState } from 'react'
import { useOnline } from '../../auth/use-online'
import { useSession } from '../../auth/use-session'
import { NoHouseholdScreen } from '../no-household/no-household-screen'
import { AuthCard } from '../../components/auth-card'
import { Callout } from '../../components/callout'
import { TextField } from '../../components/text-field'
import { StepBar } from './step-bar'
import { deviceTimeZone, listTimeZones } from './time-zones'
import { useCreateHousehold } from './use-create-household'
import { hasErrors, validate, type FormErrors } from './validate'

const DEFAULT_COLOUR = '#2967bd'
const NO_ERRORS: FormErrors = { name: null, displayName: null }

export function CreateHouseholdScreen(): React.JSX.Element {
  const device = deviceTimeZone()
  const online = useOnline()
  const { status, create } = useCreateHousehold()
  const [name, setName] = useState('')
  const [displayName, setDisplayName] = useState('')
  const [homeTz, setHomeTz] = useState(device)
  const [colour, setColour] = useState(DEFAULT_COLOUR)
  const [errors, setErrors] = useState<FormErrors>(NO_ERRORS)
  const { state } = useSession()
  const creating = status === 'creating'
  const blocked = creating || !online

  function submit(): void {
    if (blocked) return
    const found = validate(name, displayName)
    setErrors(found)
    if (hasErrors(found)) return
    void create({ name, homeTz, displayName, colour })
  }

  if (status === 'noInvite') {
    return <NoHouseholdScreen username={state.status === 'ready' ? state.username : ''} />
  }

  return (
    <AuthCard top>
      <StepBar />
      <h1 className="auth-heading">{t('household.createHeading')}</h1>
      {online ? null : (
        <Callout
          tone="warning"
          icon="offline"
          title={t('household.offlineTitle')}
          hint={t('household.offlineHint')}
          isAlert={false}
        />
      )}
      {status === 'failed' ? (
        <Callout
          tone="danger"
          icon="alert"
          title={t('household.failedTitle')}
          hint={t('household.failedHint')}
          isAlert
        />
      ) : null}
      <form
        className="auth-form"
        noValidate
        onSubmit={(event) => {
          event.preventDefault()
          submit()
        }}
      >
        <TextField
          label={t('household.householdName')}
          value={name}
          onChange={setName}
          autoComplete="off"
          placeholder={t('household.householdNameHint')}
          error={errors.name}
        />
        <TextField
          label={t('household.yourName')}
          value={displayName}
          onChange={setDisplayName}
          autoComplete="name"
          error={errors.displayName}
        />
        <div className="field">
          <label htmlFor="household-tz" className="field-label">
            {t('household.timeZone')}
          </label>
          <div className="field-control">
            <select
              id="household-tz"
              className="field-select"
              value={homeTz}
              onChange={(event) => {
                setHomeTz(event.target.value)
              }}
            >
              {listTimeZones(device).map((zone) => (
                <option key={zone} value={zone}>
                  {zone}
                </option>
              ))}
            </select>
            <ChevronDown aria-hidden="true" className="field-select-icon" />
          </div>
        </div>
        <div className="field">
          <span className="field-label">{t('household.colour')}</span>
          <MemberColourPicker value={colour} onChange={setColour} />
        </div>
        <div className="form-actions">
          <Button type="submit" aria-disabled={blocked} data-busy={creating}>
            {creating ? <Spinner /> : <House aria-hidden="true" />}
            {t('household.create')}
          </Button>
        </div>
      </form>
    </AuthCard>
  )
}
