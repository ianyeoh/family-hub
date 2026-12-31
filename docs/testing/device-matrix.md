# Device matrix

Real devices the repository owner runs per release. Each row runs in both orientations where the device allows it, and at the largest system text size.

| Device | Browser | Orientation | Largest system text size | Stories to run | 24-hour keep-awake run | What the adult must set |
|---|---|---|---|---|---|---|
| iPad | Safari, Home Screen web app | portrait, landscape | on | F4, F6, F10, S13, C1 | yes | Guided Access or Auto-Lock set to Never |
| Android tablet | Chrome | portrait, landscape | on | F4, F6, F10, S13, C1 | yes | Stay awake while charging |
| iPhone | Safari, Home Screen web app for push | portrait | on | F4, F6, F10, S13, C1 | no | Add to Home Screen, allow notifications |
| Android phone | Chrome | portrait | on | F4, F6, F10, S13, C1 | no | Allow notifications |

- Web push on iPhone works only from the Home Screen. Android Chrome works with or without installation, so S13 runs both ways on the Android phone.
- Each run records the device model, the OS version and the commit under test in the run summary.
- Playwright covers Chromium and WebKit. WebKit approximates Safari and does not replace these runs.
