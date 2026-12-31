# Theming

Light and dark follow the device. A manual choice overrides it and is stored in `localStorage['fh.theme']` as `light` or `dark`. Any other stored value means `system`.

| Preference | `data-theme` on `<html>` | Result |
|---|---|---|
| `system` | absent | `prefers-color-scheme` decides |
| `light` | `light` | light tokens |
| `dark` | `dark` | dark tokens |

## Flow

1. `apps/web/src/main.tsx` calls `applyStoredTheme()` before the first render, so a reload shows the stored theme with no flash.
2. `ThemeProvider` holds the preference. `useTheme()` returns it with `setPreference`, which stores the value and applies it.
3. The sonner toaster reads the same preference.

There is no inline script in `index.html`, because the CSP forbids it. No settings screen exists yet.

## Member colours

`MEMBER_COLOURS` lists the eight `--member-<name>` triples of `tokens.css` in file order. `hex` is the light value and is what `Profile.colour` stores. `resolveMemberColour` maps a stored hex to a name, or `null`.

`MemberBadge` shows a circle with the first letter, a bar and the full name. The name always shows, so colour is never the only signal. An unknown colour uses `--neutral-chip` and `--neutral-chip-ink`.

## Checks

- `member-contrast.test.ts`: ink on soft and on `--bg` at least 4.5:1, base on `--bg` and `--surface` at least 3:1, in both themes.
- `member-colours-sync.test.ts`: the hex list matches `tokens.css`.
- `e2e/tests/theme.spec.ts`: the `body` background follows the device, the stored value and a reload.
