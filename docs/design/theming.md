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

`Profile.colour` is any lower-case `#rrggbb` that passes the rules in CONTRACTS section 4.2. There is no preset palette and no shape. A member is shown by colour, avatar (photo when set, else the initial) and name.

`packages/core` holds `MemberColourSchema`, `adjustMemberColour`, `memberTextColour`, `memberTouchFill`, `memberTokens`, `colourDistance` and `suggestMemberColour`. The web app sets `--m`, `--m-soft`, `--m-ink`, `--m-on` and `--m-fill` on each member's elements from `memberTokens`. Components use only these variables. An unknown or missing colour uses `--neutral-chip` and `--neutral-chip-ink`.

`MemberColourPicker` in `packages/ui` is the one colour control. It holds the saturation and brightness area, the hue slider, the hex field, the avatar preview, the adjusted note and the close-colour warning. U2, U3 and U4 use it.

`MEMBER_COLOURS` (#21) is removed when #43 lands, together with the `--member-<name>` tokens, `.m-<name>` classes, `resolveMemberColour` and the shape badge of `MemberBadge`. The default colour comes from `suggestMemberColour`, not from a list.

## Checks

- `member-colour.test.ts` (`core`): the fixed vectors of CONTRACTS section 4.2, and for 1,000 random colours: the adjusted colour has 3:1 on all four surfaces, the initial has 4.5:1, the touch fill has 7:1, ink on soft has 4.5:1.
- `dark-scopes-match.test.ts`: the `prefers-color-scheme` dark block equals the `[data-theme="dark"]` block.
- `e2e/tests/theme.spec.ts`: the `body` background follows the device and the stored value. With the app bundle held back, `data-theme` and the `body` background already match the stored value.
