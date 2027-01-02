import { expect, it } from 'vitest'

it('exposes the shared components and helpers', async () => {
  const entry = await import('./index')

  expect(Object.keys(entry).sort()).toEqual(
    [
      'Button',
      'Dialog',
      'EmptyState',
      'FormFooter',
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
      'MemberColourPicker',
      'MemberBadge',
      'THEME_COLOURS',
      'ThemeProvider',
      'Spinner',
      'Toaster',
      'applyStoredTheme',
      'cn',
      'formatItemCount',
      'formatLastUpdated',
      'toast',
      'useTheme',
    ].sort(),
  )
})
