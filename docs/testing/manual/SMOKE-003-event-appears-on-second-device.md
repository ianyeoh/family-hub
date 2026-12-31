id: MT-SMOKE-003
story: SMOKE
title: An event added on one device shows on a second device within 10 seconds (F9, C1)
device: two desktop windows, 1280x800, Chromium, each in its own private window
preconditions:
  - SMOKE-002 has run. The same Google test account signs in on both windows
  - Event creation and deletion exist (#57, #58). The Today screen exists (#65). The realtime client exists (#56)
  - No event titled `Smoke event 003` exists
steps:
  1. In window A, go to the app URL and sign in with the test account.
  2. In window B, go to the app URL and sign in with the same test account.
  3. In window B, stay on the Today screen and do not reload it.
  4. In window A, select the add event control.
  5. In window A, enter the title `Smoke event 003`.
  6. In window A, set the start time to the next full hour today.
  7. In window A, select Save, and start a 10-second timer at the same moment.
  8. In window B, read the Today screen when the timer ends.
  9. In window A, open `Smoke event 003` and delete it.
expected:
  1. Window A shows the Today screen.
  2. Window B shows the Today screen.
  3. Window B shows no `Smoke event 003`.
  4. Window A opens the event form.
  5. The title field shows `Smoke event 003`.
  6. The start field shows the next full hour of today.
  7. Window A shows `Smoke event 003` on the Today screen.
  8. Window B shows `Smoke event 003` at the same time as in window A, with no reload.
  9. Both windows no longer show `Smoke event 003`.
evidence: screenshots of window A after step 7 and of window B after step 8, named MT-SMOKE-003-7.png and MT-SMOKE-003-8.png
result: not run
tested_by: not run
commit: not run
