# Replan screens

Redrawn for username and password sign-in and the calendar order. Each state has `-desktop` (1280x800), `-phone` (390x844) and `-tablet` (1180x820) PNGs. `dark-` files are the dark theme.

## U1 Sign in

Default: `U1/desktop.png`, `phone.png`, `tablet.png`.

- state-empty
- state-failed
- state-load-error
- state-locked
- state-new-password
- state-new-password-mismatch
- state-new-password-short
- state-no-household
- state-offline
- state-providers-google
- state-providers-google-wrong
- state-providers-three
- state-providers-two
- state-session-ended
- state-signed-out
- state-signing-in
- state-temp-expired
- state-wrong

The default is the no-provider page (MVP). `state-providers-*` show the separator and provider buttons for one, two and three enabled providers (`dark-` files for the dark theme).

## U2 Create household

Redrawn for the free member colour picker, form actions and the single-column layout (`docs/design/layout.md`). Default: `U2/desktop.png`, `phone.png`, `tablet.png` (Household name empty with the placeholder "Smith home").

- state-adjusted
- state-creating
- state-errors
- state-failed
- state-filled
- state-home-one-member
- state-offline

## U3 People

Redrawn for the free member colour picker, form actions and the single-column layout (`docs/design/layout.md`). Default: `U3/desktop.png`, `phone.png`, `tablet.png`.

- state-add
- state-add-adjusted
- state-add-close
- state-add-duplicate
- state-add-limit
- state-delete
- state-edit
- state-edit-login
- state-edit-me
- state-edit-photo
- state-reset-confirm
- state-reset-error
- state-reset-fresh
- state-reset-limit
- state-reset-offline
- state-reset-shown

## U4 Join by invite

Default: `U4/desktop.png`, `phone.png`, `tablet.png` (the invite page, step 1). Steps: `state-sign-in-*` (step 2, U1 with the invite banner), `state-create-account-*` (step 3), `state-profile-*` (step 4). The colour control on the profile step is the one drawn for U2 (`design/member-colour-picker`).

- state-already-member
- state-create-account
- state-create-busy
- state-create-failed
- state-create-offline
- state-create-password-short
- state-create-username-invalid
- state-create-username-taken
- state-expired
- state-loading
- state-not-found
- state-offline
- state-profile
- state-profile-busy
- state-profile-failed
- state-profile-name-empty
- state-sign-in
- state-sign-in-busy
- state-sign-in-offline
- state-sign-in-wrong
- state-signed-in
- state-used

## U13 Connect a calendar

Redrawn in one column (`docs/design/layout.md`). Default: `U13/desktop.png`, `phone.png`, `tablet.png`.

- state-choose-calendars
- state-connecting
- state-disconnect
- state-load-error
- state-loading
- state-offline
- state-saved
- state-steps
- state-two-factor
- state-wrong-password

## U14 Sync status

Default: `U14/desktop.png`, `phone.png`, `tablet.png`.

- state-delayed
- state-needs-password
- state-never
- state-none
- state-syncing
- state-tablet-delayed
- state-tablet-ok
- state-tablet-password

## U23 Calendar feeds

Redrawn in one column: the feed list, then one screen per feed. Default: `U23/desktop.png`, `phone.png`, `tablet.png`.

- state-copied
- state-detail
- state-empty
- state-error
- state-off
- state-offline
- state-rotate
- state-rotated
- state-subscribe-android
- state-titles-on
- state-turn-off

## U24 Device mode

Personal or Shared device, the family view on a shared device, the member picker, the PIN step, a member's view and Settings > This device. Phone (390x844) and tablet (1180x820); no desktop drafts. Default: `U24/tablet.png`, `phone.png` (the mode choice: Shared preselected on a tablet, Personal on a phone).

- state-child-phone
- state-child-tablet
- state-family-tablet
- state-member-everyone-tablet
- state-member-idle-tablet
- state-member-phone
- state-member-tablet
- state-picker-phone
- state-picker-tablet
- state-pin-phone
- state-pin-tablet
- state-pin-wrong-phone
- state-pin-wrong-tablet
- state-settings-confirm-phone
- state-settings-phone
- state-settings-tablet
