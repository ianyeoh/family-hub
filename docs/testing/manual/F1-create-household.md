id: MT-F1-001
story: F1 create household, #43
title: create a household on a phone
device: iPhone, Safari
preconditions:
  - a login with a claimed found invite and no household exists in the dev pool
  - the app is open at the dev URL, signed in
steps:
  1. open the app
  2. type "Test home" in Household name and "Ana" in Your name
  3. press Create household
expected:
  1. the Create household screen shows with Household name, Your name, Time zone and Your colour
  2. Time zone shows the phone zone, and the Create household button is full width at the bottom of the form
  3. the home opens with the heading "Test home", Ana's profile card and Add people
evidence: screenshots after step 1 and after step 3, named MT-F1-001-1.png and MT-F1-001-3.png
result: pass | fail
tested_by: <session>
commit: <sha>

id: MT-F1-002
story: F1 create household, #43
title: create on a desktop and check the colour on the home card
device: desktop, Chrome
preconditions:
  - a login with a claimed found invite and no household exists in the dev pool
steps:
  1. open the app
  2. type #f2d94e in Hex and press Tab
  3. type the names and press Create household
expected:
  1. the Create household button sits at the bottom right of the form
  2. Hex shows #a18a0c and the line "Adjusted from #f2d94e for contrast." shows
  3. the initial on Ana's profile card is on #a18a0c
evidence: screenshots after step 2 and after step 3, named MT-F1-002-2.png and MT-F1-002-3.png
result: pass | fail
tested_by: <session>
commit: <sha>

id: MT-F1-006
story: F1 create household, #43
title: pick a colour by touch on the tablet and by keyboard on a desktop
device: tablet landscape, Safari, and desktop, Chrome
preconditions:
  - a login with a claimed found invite and no household exists in the dev pool
steps:
  1. on the tablet, drag a finger across the colour area
  2. on the desktop, focus the colour area and press the arrow keys, then Shift with an arrow key
expected:
  1. the thumb follows the finger and the page does not scroll
  2. an arrow key moves the thumb 1 %, Shift with an arrow key moves it 10 %, and Hex follows
evidence: screenshots after step 1 and after step 2, named MT-F1-006-1.png and MT-F1-006-2.png
result: pass | fail
tested_by: <session>
commit: <sha>
