id: MT-SMOKE-005
story: SMOKE
title: A list item added offline shows will sync and reaches a second device within 10 seconds of reconnecting (F11)
device: two desktop windows, 1280x800, Chromium, each in its own private window
preconditions:
  - SMOKE-002 has run. The same Google test account signs in on both windows
  - Lists, list items and offline list edits exist (#83, #84, #85)
  - A list titled `Smoke list` exists and holds no item titled `Smoke item 005`
steps:
  1. In window A, go to the app URL, sign in, and open `Smoke list`.
  2. In window B, go to the app URL, sign in, and open `Smoke list`.
  3. In window A, open the developer tools, select the Network tab, and select Offline in the throttling list.
  4. In window A, add an item titled `Smoke item 005`.
  5. In window A, read the new item.
  6. In window A, select No throttling in the throttling list, and start a 10-second timer at the same moment.
  7. In window B, read the list when the timer ends, with no reload.
  8. In window A, delete `Smoke item 005`.
expected:
  1. Window A shows `Smoke list` with no `Smoke item 005`.
  2. Window B shows `Smoke list` with no `Smoke item 005`.
  3. Window A shows an offline notice.
  4. Window A lists `Smoke item 005`.
  5. The item shows the text `will sync`.
  6. The text `will sync` is gone from the item in window A.
  7. Window B lists `Smoke item 005`.
  8. Both windows no longer list `Smoke item 005`.
evidence: screenshots of window A after step 5 and of window B after step 7, named MT-SMOKE-005-5.png and MT-SMOKE-005-7.png
result: not run
tested_by: not run
commit: not run
