id: MT-SMOKE-001
story: SMOKE
title: Opening the app URL shows the Family Hub heading and no console errors
device: desktop 1280x800, Chromium
preconditions:
  - The dev stage is deployed. The app URL is the value of output `WebOrigin` of stack `FamilyHub-dev-Web` (see `docs/operations/deploy.md`, added by #26)
  - The browser has no saved site data for the app URL (use a new private window)
steps:
  1. Open a new private window and set its size to 1280x800.
  2. Open the developer tools and select the Console tab.
  3. Go to the app URL.
  4. Wait until the page stops loading.
expected:
  1. The window is 1280x800 and the Console tab is empty.
  2. The page shows a heading with the text `Family Hub`.
  3. The Console tab lists no entry with the level Error.
  4. The Network tab lists no request with a status of 400 or higher.
evidence: screenshot after step 4 with the Console tab open, named MT-SMOKE-001-4.png
result: not run
tested_by: not run
commit: not run
