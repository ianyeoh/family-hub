id: MT-SMOKE-004
story: SMOKE
title: Going offline shows the offline notice within 10 seconds and disables event edit (F6)
device: desktop 1280x800, Chromium
preconditions:
  - SMOKE-002 has run. The test account is signed in on the Today screen
  - The offline and last-updated banner exists (#70). Event creation exists (#57)
  - An event titled `Smoke event 004` exists today
steps:
  1. Open the developer tools and select the Network tab.
  2. In the throttling list, select Offline, and start a 10-second timer at the same moment.
  3. Read the top of the Today screen when the timer ends.
  4. Select `Smoke event 004`.
  5. Look for the edit control in the event detail.
  6. In the throttling list, select No throttling, and start a 10-second timer at the same moment.
  7. Read the top of the Today screen when the timer ends.
expected:
  1. The Network tab is open and the throttling list shows No throttling.
  2. The throttling list shows Offline.
  3. An offline notice shows at the top of the Today screen.
  4. The event detail opens and shows the title `Smoke event 004`.
  5. The edit control is disabled and does not open the event form when selected.
  6. The throttling list shows No throttling.
  7. The offline notice is gone and a last-updated time within 1 minute of the clock shows.
evidence: screenshots after step 3 and after step 5, named MT-SMOKE-004-3.png and MT-SMOKE-004-5.png
result: not run
tested_by: not run
commit: not run
