import { expect, it } from 'vitest'

it('exposes the shared components and helpers', async () => {
  const entry = await import('./index')

  expect(Object.keys(entry).sort()).toEqual(
    [
      'Button',
      'Dialog',
      'EmptyState',
      'ErrorState',
      'LoadingState',
      'StaleState',
      'DialogClose',
      'DialogContent',
      'DialogDescription',
      'DialogFooter',
      'DialogHeader',
      'DialogTitle',
      'DialogTrigger',
      'Input',
      'MEMBER_COLOURS',
      'MemberBadge',
      'THEME_COLOURS',
      'ThemeProvider',
      'Spinner',
      'Toaster',
      'applyStoredTheme',
      'cn',
      'resolveMemberColour',
      'toast',
      'useTheme',
    ].sort(),
  )
})
