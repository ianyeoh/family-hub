import { expect, it } from 'vitest'

it('exposes the shared components and helpers', async () => {
  const entry = await import('./index')

  expect(Object.keys(entry).sort()).toEqual(
    [
      'Button',
      'Dialog',
      'DialogClose',
      'DialogContent',
      'DialogDescription',
      'DialogFooter',
      'DialogHeader',
      'DialogTitle',
      'DialogTrigger',
      'Input',
      'Spinner',
      'Toaster',
      'cn',
      'toast',
    ].sort(),
  )
})
