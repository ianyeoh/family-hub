---
mode: manual
description: Writing and running manual test cases
---

# Manual test cases

Manual cases cover what automation cannot judge: legibility from 3 metres, touch feel, layout on a real tablet, install as a Home Screen app, notification arrival.

## Who runs them

- A subagent that did not write or review the code runs them, in a real rendered browser (Playwright, headed or headless with screenshots). It starts from the case file and the build only, not the author's notes.
- The tester never fixes what it finds. It records the failure and stops that case.
- Real-device cases (iPad, Android tablet, iPhone, Android phone) are listed in the release checklist and run by the repository owner.
- The author never marks a manual case as passed.

## Where cases live

- One file per case: `docs/testing/manual/<story-id>-<slug>.md`, from `docs/testing/manual/0000-template.md`.
- Evidence of a run: `docs/testing/runs/<YYYY-MM-DD>-<commit>/<case-id>-<step>.png`.

## Case format

```
id: MT-F11-003
story: F11
title: Checking an item moves it below unchecked items
device: tablet landscape 1180x820, Chromium
preconditions:
  - Household "Test home" with list "Groceries" holding 3 unchecked items
steps:
  1. Open Groceries.
  2. Tap the first item.
expected:
  1. The first item shows struck through.
  2. It sits below the two unchecked items.
  3. A second device on the same list shows the same order within 10 seconds.
evidence: screenshot after step 2, named MT-F11-003-2.png
result: pass | fail
tested_by: <subagent session>
commit: <sha tested>
```

- `id` is `MT-<story>-<nn>` and never reused.
- Steps are numbered, one action each, written so a person who has never seen the app can follow them.
- Every expected result is observable and specific. No "works", "looks fine", "as expected".
- Each case ends with at least one screenshot. A pass without evidence is a fail.
- State the viewport and browser. Cases for tablet UI run at 1180x820 and 1024x768.

## Execution

1. Build the exact commit under test. Record the sha.
2. Run every case for the stories in the change, plus the smoke set (`MT-SMOKE-*`).
3. For each failure: save the screenshot, write the observed result next to the expected one, open an issue per defect in the format of `issue-writing.md`.
4. Write a run summary: cases run, passed, failed, blocked, with links to evidence.
5. A change is not done while any case for its stories fails.
