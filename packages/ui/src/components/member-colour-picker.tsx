import { adjustMemberColour, hexToHsv, hsvToHex, MEMBER_COLOUR_PATTERN, t } from '@family-hub/core'
import { useId, useState, type ReactElement } from 'react'
import { ColourArea, type Hsv } from './colour-area'
import { Input } from './input'

const HUE_MAX = 360
const MIN_SATURATION = 0.01

type PickerState = { hsv: Hsv; picked: string | null; text: string; invalid: boolean }

function stateFor(hsv: Hsv): PickerState {
  const picked = hsvToHex(hsv)
  const adjusted = adjustMemberColour(picked)
  if (adjusted === picked) return { hsv, picked: null, text: picked, invalid: false }
  const next = hexToHsv(adjusted)
  return {
    hsv: [next[1] < MIN_SATURATION ? hsv[0] : next[0], next[1], next[2]],
    picked,
    text: adjusted,
    invalid: false,
  }
}

function MemberColourPicker({
  value,
  onChange,
}: {
  value: string
  onChange: (colour: string) => void
}): ReactElement {
  const id = useId()
  const [state, setState] = useState<PickerState>(() => ({
    hsv: hexToHsv(value),
    picked: null,
    text: value,
    invalid: false,
  }))

  function pick(hsv: Hsv): void {
    const next = stateFor(hsv)
    setState(next)
    onChange(adjustMemberColour(hsvToHex(hsv)))
  }

  function commit(): void {
    const text = state.text.trim()
    if (!MEMBER_COLOUR_PATTERN.test(text.toLowerCase()) || !/^#/.test(text)) {
      setState({ ...state, text: value, invalid: true })
      return
    }
    pick(hexToHsv(text.toLowerCase()))
  }

  const [hue] = state.hsv
  return (
    <div className="flex flex-col gap-(--gap-field)" data-slot="member-colour-picker">
      <ColourArea hsv={state.hsv} onPick={pick} />
      <div className="flex flex-col gap-1">
        <label htmlFor={`${id}-hue`} className="text-body font-[number:var(--fw-medium)] text-ink">
          {t('colourPicker.hue')}
        </label>
        <input
          id={`${id}-hue`}
          type="range"
          min={0}
          max={HUE_MAX}
          value={Math.round(hue)}
          className="min-h-target w-full accent-accent"
          onChange={(event) => {
            pick([Number(event.target.value), state.hsv[1], state.hsv[2]])
          }}
        />
      </div>
      <div className="flex flex-col gap-1">
        <label htmlFor={`${id}-hex`} className="text-body font-[number:var(--fw-medium)] text-ink">
          {t('colourPicker.hex')}
        </label>
        <Input
          id={`${id}-hex`}
          value={state.text}
          autoComplete="off"
          spellCheck={false}
          aria-invalid={state.invalid ? true : undefined}
          aria-describedby={`${id}-note`}
          onChange={(event) => {
            setState({ ...state, text: event.target.value, invalid: false })
          }}
          onBlur={commit}
          onKeyDown={(event) => {
            if (event.key === 'Enter') commit()
          }}
        />
        <p id={`${id}-note`} className="text-meta text-ink-2">
          {state.invalid ? t('colourPicker.hexInvalid') : null}
          {!state.invalid && state.picked !== null
            ? t('colourPicker.adjustedFrom').replace('{colour}', state.picked)
            : null}
        </p>
      </div>
    </div>
  )
}

export { MemberColourPicker }
