import { act, cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { useOnline } from './use-online'

function Probe(): React.JSX.Element {
  return <p>{useOnline() ? 'online' : 'offline'}</p>
}

describe('FH-41 online state', () => {
  afterEach(() => {
    cleanup()
    vi.restoreAllMocks()
  })

  it('follows the browser online and offline events', () => {
    const onLine = vi.spyOn(window.navigator, 'onLine', 'get')
    onLine.mockReturnValue(true)
    render(<Probe />)

    onLine.mockReturnValue(false)
    act(() => {
      window.dispatchEvent(new Event('offline'))
    })

    expect(screen.getByText('offline')).toBeTruthy()

    onLine.mockReturnValue(true)
    act(() => {
      window.dispatchEvent(new Event('online'))
    })

    expect(screen.getByText('online')).toBeTruthy()
  })
})
