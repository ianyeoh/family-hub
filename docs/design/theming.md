# Theming

Light and dark follow the device. A manual choice overrides it and is stored in `localStorage['fh.theme']` as `light` or `dark`. Any other stored value means `system`.

| Preference | `data-theme` on `<html>` | Result |
|---|---|---|
| `system` | absent | `prefers-color-scheme` decides |
| `light` | `light` | light tokens |
| `dark` | `dark` | dark tokens |

## Flow

1. `apps/web/public/theme-init.js` is a classic script in `<head>` of `index.html`. It runs before the first paint, sets `data-theme` from the stored value and sets the `theme-color` meta. It is a same-origin file, so the CSP keeps `script-src 'self'` and allows no inline script.
2. `apps/web/src/main.tsx` still calls `applyStoredTheme()` before the first render.
3. `ThemeProvider` holds the preference. `useTheme()` returns it with `setPreference`, which stores the value and applies it. It also sets the `theme-color` meta, and follows the device while the preference is `system`.
4. The sonner toaster reads the same preference. Outside a `ThemeProvider` it uses `system`, so mounting `Toaster` alone does not throw.

`THEME_COLOURS` holds the two browser bar colours. They equal `--bg` in each theme, and `theme-colour-sync.test.ts` fails when they drift. `theme-init.js` repeats the two values because it cannot import, and `theme-init.test.ts` fails when they differ from `THEME_COLOURS`.

No settings screen exists yet. A second open tab keeps its theme until reload, because no `storage` listener exists.

## Member colours

A member colour is a free `#rrggbb` value stored in `Profile.colour`, not a token. `adjustMemberColour` in `core` keeps it at 3:1 or better on `--surface` and `--bg` in both themes (CONTRACTS section 4.2). `MemberColourPicker` in `packages/ui` picks it. The profile mapper reads any stored colour as text, so a retired hex still reaches `MemberBadge`.

`MemberBadge` shows the first letter on a circle in the member colour, in black or white by contrast, and the full name. Members have no shapes. A person is colour, initial or photo, and name, so colour is never the only signal. An unknown colour uses `--neutral-chip` and `--neutral-chip-ink`.

Draft screens use four sample members: Ana `#7b3fb0` (purple), Ben `#2b5f9e` (blue), Ivy `#b4560a` (orange) and Kit `#1f7a5c` (green). Ana was `#a23b72` and Ivy `#b23a1a` until January 2027; that pink and red were hard to tell apart at chip size.

## Checks

- `member-colour.test.ts` (`core`): an adjusted colour has 3:1 on `--surface` and `--bg` in both themes for 1,000 random colours.
- `dark-scopes-match.test.ts`: the `prefers-color-scheme` dark block equals the `[data-theme="dark"]` block.
- `e2e/tests/theme.spec.ts`: the `body` background follows the device and the stored value. With the app bundle held back, `data-theme` and the `body` background already match the stored value.

## Radius tokens

`--radius-round` is 50% and gives a circle only on a square box. A box with unequal width and height, such as the 52x32 switch track, a chip or a badge, uses `--radius-pill` (9999px), which gives a half-height radius at any size. Components use `rounded-(--radius-pill)` and never a % radius or `rounded-full`. `tools/check-ui-drafts.mjs` fails a UI source file that sets a % radius.
