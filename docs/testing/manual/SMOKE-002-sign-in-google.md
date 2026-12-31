id: MT-SMOKE-002
story: SMOKE
title: Signing in with Google lands on the Today screen
device: desktop 1280x800, Chromium
preconditions:
  - The dev stage is deployed with the auth stack (#36). The app URL is the value of output `WebOrigin` of stack `FamilyHub-dev-Web`
  - Sign-in with Google exists (#41) and the household exists for the test account (#43)
  - A Google test account that belongs to no real family. The tester has its password
  - The browser has no saved site data for the app URL (use a new private window)
steps:
  1. Go to the app URL.
  2. Select the Google sign-in button.
  3. On the Google page, choose the test account and enter its password.
  4. If Google asks for consent, select Allow.
  5. Wait until the app page loads.
expected:
  1. The app shows a sign-in screen with a Google sign-in button.
  2. The browser opens a Google page that lists the account chooser.
  3. The Google page accepts the account and returns to the app URL.
  4. The consent page, when shown, closes after Allow.
  5. The path in the address bar is `/` and the page shows the heading `Today`.
evidence: screenshots after step 1 and after step 5, named MT-SMOKE-002-1.png and MT-SMOKE-002-5.png
result: not run
tested_by: not run
commit: not run
