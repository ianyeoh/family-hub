id: MT-F3-001
story: F3 sign-in, #41
title: sign in on iPhone Safari and as a Home Screen app
device: iPhone, Safari and the Home Screen app
preconditions:
  - a login with a household exists in the dev pool
  - the app is open at the dev URL, signed out
steps:
  1. open the dev URL in Safari
  2. type the username and password, press Sign in
  3. add the app to the Home Screen and open it from there
expected:
  1. the sign-in screen shows with Username, Password and Sign in
  2. the app opens on the first route with no second prompt
  3. the Home Screen app is still signed in
evidence: screenshots after step 1 and after step 3, named MT-F3-001-1.png and MT-F3-001-3.png
result: pass | fail
tested_by: <session>
commit: <sha>

id: MT-F3-002
story: F3 sign-in, #41
title: sign in on an Android phone in Chrome
device: Android phone, Chrome
preconditions:
  - a login with a household exists in the dev pool
steps:
  1. open the dev URL in Chrome
  2. type the username and password, press Sign in
  3. close Chrome and open the dev URL again
expected:
  1. the sign-in screen shows
  2. the app opens
  3. the app opens with no sign-in prompt
evidence: screenshots after step 1 and after step 3, named MT-F3-002-1.png and MT-F3-002-3.png
result: pass | fail
tested_by: <session>
commit: <sha>

id: MT-F3-003
story: F3 sign-in, #41
title: sign out and check that no household data remains
device: desktop browser
preconditions:
  - signed in with a household
steps:
  1. open Settings and press Sign out
  2. open the browser storage tools for the site
  3. reload the dev URL
expected:
  1. the page shows "You are signed out" and the button "Sign in again"
  2. local storage holds no Cognito key and no `family-hub.last-session`, and IndexedDB holds no `family-hub` database
  3. the sign-in screen shows and no request to `/api/household` appears
evidence: screenshots after step 1 and after step 2, named MT-F3-003-1.png and MT-F3-003-2.png
result: pass | fail
tested_by: <session>
commit: <sha>

id: MT-F3-004
story: F3 sign-in, #41
title: fill the form from a password manager
device: desktop browser with a password manager, and iPhone Safari with iCloud Keychain
preconditions:
  - a saved login for the dev URL
steps:
  1. open the dev URL signed out
  2. fill the form with the password manager
  3. press Sign in
expected:
  1. the sign-in screen shows
  2. Username and Password fill from the saved login
  3. the app opens
evidence: screenshot after step 2, named MT-F3-004-2.png
result: pass | fail
tested_by: <session>
commit: <sha>

id: MT-F3-005
story: F3 sign-in, #41
title: six wrong passwords in a row, then check the lockout text
device: desktop browser
preconditions:
  - a login in the dev pool
steps:
  1. type the username and a wrong password, press Sign in, six times
  2. type the correct password and press Sign in
expected:
  1. the sixth attempt shows "Too many attempts" and "Try again in a few minutes."
  2. the same text shows until the lockout ends, then the app opens
evidence: screenshot after step 1, named MT-F3-005-1.png
result: pass | fail
tested_by: <session>
commit: <sha>
