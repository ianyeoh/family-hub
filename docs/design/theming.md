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

`MEMBER_COLOURS` lists the eight `--member-<name>` triples of `tokens.css` in file order: orange `#b4560a`, ochre `#c57800`, cobalt `#124279`, sky `#2f86c4`, purple `#7b3fb0`, slate `#677a99`, violet `#6739cb` and teal `#227b62`. The orange and the purple replace an earlier red and pink that were hard to tell apart at chip size. `hex` is the light value and is what `Profile.colour` stores. The profile mapper reads any stored colour as text, so a retired hex reaches `MemberBadge`. `resolveMemberColour` maps a stored hex to a name, or `null`.

`MemberBadge` shows a circle with the first letter in the member colour and the full name, with a bar in the member colour. Members have no shapes. A person is colour, initial or photo, and name, so colour is never the only signal. An unknown colour uses `--neutral-chip` and `--neutral-chip-ink`.

## Checks

- `member-contrast.test.ts`: ink on soft and on `--bg` at least 4.5:1, base on `--bg` and `--surface` at least 3:1, in both themes. A token missing from the dark block fails the test.
- `member-separation.test.ts`: every pair of base colours is at least 12 apart (CIELAB distance, CIE76) in each theme, for normal vision and as seen with protan, deutan and tritan colour vision. `colour-distance.ts` holds the simulation. ADR 0030 records the presets and the rule.
- `e2e/tests/member-chips.spec.ts`: renders every preset chip at 14 px side by side in light and dark from `tokens.css` and saves a screenshot as a test artifact. It is not an app route.
- `dark-scopes-match.test.ts`: the `prefers-color-scheme` dark block equals the `[data-theme="dark"]` block.
- `member-colours-sync.test.ts`: the hex list matches `tokens.css`.
- `e2e/tests/theme.spec.ts`: the `body` background follows the device and the stored value. With the app bundle held back, `data-theme` and the `body` background already match the stored value.

## Radius tokens

`--radius-round` is 50% and gives a circle only on a square box. A box with unequal width and height, such as the 52x32 switch track, a chip or a badge, uses `--radius-pill` (9999px), which gives a half-height radius at any size. Components use `rounded-(--radius-pill)` and never a % radius or `rounded-full`. `tools/check-ui-drafts.mjs` fails a UI source file that sets a % radius.
