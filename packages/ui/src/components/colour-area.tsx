import { useRef } from 'react'
import type { CSSProperties, KeyboardEvent, PointerEvent, ReactElement } from 'react'
import { t } from '@family-hub/core'

export type Hsv = readonly [number, number, number]

const PERCENT = 100
const SMALL_STEP = 0.01
const LARGE_STEP = 0.1

const KEY_DELTAS: Record<string, readonly [number, number]> = {
  ArrowRight: [1, 0],
  ArrowLeft: [-1, 0],
  ArrowUp: [0, 1],
  ArrowDown: [0, -1],
}

function clamp(value: number): number {
  return Math.min(1, Math.max(0, value))
}

function percent(value: number): number {
  return Math.round(value * PERCENT)
}

export function ColourArea({
  hsv,
  onPick,
}: {
  hsv: Hsv
  onPick: (next: Hsv) => void
}): ReactElement {
  const [hue, saturation, brightness] = hsv
  const active = useRef(false)
  const valueText = t('colourPicker.areaValue')
    .replace('{saturation}', String(percent(saturation)))
    .replace('{brightness}', String(percent(brightness)))

  function pointAt(event: PointerEvent<HTMLDivElement>): void {
    const box = event.currentTarget.getBoundingClientRect()
    const x = clamp((event.clientX - box.left) / box.width)
    const y = clamp((event.clientY - box.top) / box.height)
    onPick([hue, x, 1 - y])
  }

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>): void {
    const delta = KEY_DELTAS[event.key]
    if (delta === undefined) return
    event.preventDefault()
    const step = event.shiftKey ? LARGE_STEP : SMALL_STEP
    onPick([hue, clamp(saturation + delta[0] * step), clamp(brightness + delta[1] * step)])
  }

  const background: CSSProperties = {
    touchAction: 'none',
    backgroundImage: `linear-gradient(to top, black, transparent), linear-gradient(to right, white, hsl(${String(Math.round(hue))} 100% 50%))`,
  }
  const thumb: CSSProperties = {
    left: `${String(saturation * PERCENT)}%`,
    top: `${String((1 - brightness) * PERCENT)}%`,
  }

  return (
    <div
      role="slider"
      tabIndex={0}
      aria-label={t('colourPicker.area')}
      aria-valuemin={0}
      aria-valuemax={PERCENT}
      aria-valuenow={percent(saturation)}
      aria-valuetext={valueText}
      data-slot="colour-area"
      style={background}
      className="relative h-44 w-full cursor-crosshair rounded-(--radius-s) border-(length:--border-w) border-line-strong outline-none focus-visible:outline-(length:--ring-w) focus-visible:outline-offset-(--ring-offset) focus-visible:outline-solid focus-visible:outline-accent"
      onKeyDown={onKeyDown}
      onPointerDown={(event) => {
        active.current = true
        if ('setPointerCapture' in event.currentTarget) {
          event.currentTarget.setPointerCapture(event.pointerId)
        }
        pointAt(event)
      }}
      onPointerMove={(event) => {
        if (active.current) pointAt(event)
      }}
      onPointerUp={() => {
        active.current = false
      }}
      onPointerCancel={() => {
        active.current = false
      }}
    >
      <span
        aria-hidden="true"
        style={thumb}
        className="absolute size-(--icon-l) -translate-x-1/2 -translate-y-1/2 rounded-(--radius-pill) border-(length:--border-w-accent) border-surface bg-transparent shadow-[0_0_0_var(--border-w)_var(--ink)]"
      />
    </div>
  )
}
