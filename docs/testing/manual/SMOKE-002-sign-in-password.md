id: MT-SMOKE-002
story: SMOKE
title: Signing in with a username and password lands on the Today screen
device: desktop 1280x800, Chromium
preconditions:
  - The dev stage is deployed with the auth stack (#36). The app URL is the value of output `WebOrigin` of stack `FamilyHub-Dev-Web`
  - Username and password sign-in exists (#41)
  - A test login created from a founding invite (#148). The tester has its username and password
  - The browser has no saved site data for the app URL (use a new private window)
steps:
  1. Go to the app URL.
  2. Select the username field and enter the test username.
  3. Select the password field and enter the test password.
  4. Select the sign-in button.
  5. Wait until the app page loads.
expected:
  1. The app shows a sign-in screen with a username field, a password field and a sign-in button.
  2. The username field shows the test username.
  3. The password field shows masked characters only.
  4. The sign-in button starts the request and the sign-in screen closes.
  5. The path in the address bar is `/` and the page shows the heading `Today`.
evidence: screenshots after step 1 and after step 5, named MT-SMOKE-002-1.png and MT-SMOKE-002-5.png
result: not run
tested_by: not run
commit: not run
