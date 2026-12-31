import { describe, expect, it } from 'vitest'
import { buildUtilities } from './compile-theme'

const DEFAULT_PALETTE_UTILITIES = [
  'bg-red-500',
  'text-blue-600',
  'border-slate-200',
  'bg-white',
  'text-black',
  'ring-green-400',
]

describe('FH-139 theme utilities', () => {
  it.each(DEFAULT_PALETTE_UTILITIES)('does not compile %s', async (candidate) => {
    expect(await buildUtilities([candidate])).not.toContain(`.${candidate}`)
  })

  it('compiles utilities for design tokens', async () => {
    const css = await buildUtilities(['bg-accent', 'text-ink-2', 'bg-member-teal-soft'])

    expect(css).toContain('var(--accent)')
    expect(css).toContain('var(--ink-2)')
    expect(css).toContain('var(--member-teal-soft)')
  })

  it('keeps transparent and current colour utilities', async () => {
    const css = await buildUtilities(['bg-transparent', 'text-current'])

    expect(css).toContain('transparent')
    expect(css).toContain('currentcolor')
  })

  it('starts the sm breakpoint at 700px', async () => {
    expect(await buildUtilities(['sm:p-1'])).toMatch(/@media \(width >= 700px\)/)
  })

  it('starts the lg breakpoint at 1240px', async () => {
    expect(await buildUtilities(['lg:p-1'])).toMatch(/@media \(width >= 1240px\)/)
  })

  it.each(['md:p-1', 'xl:p-1', '2xl:p-1'])(
    'does not compile the default %s breakpoint',
    async (candidate) => {
      const css = await buildUtilities([candidate])

      expect(css).not.toContain(candidate.replace(':', '\\:'))
    },
  )

  it('animates dialog content in over the enter duration and out over the state duration', async () => {
    const css = await buildUtilities(['animate-dialog-in', 'animate-dialog-out'])

    expect(css).toMatch(/animation:\s*dialog-in var\(--dur-3\) var\(--ease-out\)/)
    expect(css).toMatch(/animation:\s*dialog-out var\(--dur-2\) var\(--ease-out\)/)
    expect(css).toContain('@keyframes dialog-in')
    expect(css).toContain('@keyframes dialog-out')
  })

  it('fades the dialog scrim in and out', async () => {
    const css = await buildUtilities(['animate-scrim-in', 'animate-scrim-out'])

    expect(css).toContain('@keyframes scrim-in')
    expect(css).toContain('@keyframes scrim-out')
  })

  it('drops animation under reduced motion', async () => {
    const css = await buildUtilities(['motion-reduce:animate-none'])

    expect(css).toMatch(/@media \(prefers-reduced-motion: reduce\)/)
    expect(css).toContain('animation: none')
  })
})
