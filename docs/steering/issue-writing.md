---
mode: manual
description: Writing stories, tech tickets, spikes, manual test passes and bugs
---

# Writing issues

Issues are written as a product owner or tech lead hands work to developers in an agile team. Five kinds exist: a story (user value), a tech ticket (technical work with an exact scope), a spike (time-boxed question), a test pass (manual run on real devices) and a bug.

## Voice

- Neutral, precise, declarative. State what the system does or what the developer changes.
- Short sentences, one idea each. Concrete nouns. Numbers, file paths, commands and test names are exact.
- Implementation and procedure steps are imperative and numbered ("Add the script"). Everything else is declarative ("The job fails when coverage drops").
- A restriction is a constraint stated as a fact: "No per-file threshold is set." It is not a command and not a warning.
- Acceptance criteria are testable statements, in Given / When / Then form where it helps. Each has an observable result or a number.
- No first or second person, no questions, no emojis, no em dashes, no bold-label bullets.
- Banned words and phrases: simply, just, ensure, robust, leverage, seamless, comprehensive, straightforward, basically, obviously, easy, intuitive, properly, nice, tricky, stuff, things, quick, make sure, keep in mind, note that, "Do not" and "Don't". Fenced code, code spans and double-quoted product copy are exempt, because they are quoted verbatim.

## Headers

Each kind has one fixed header set, in this order. A section with nothing to say reads `None.` The `Depends on:` line above the first header and the `Key` footer are added by tooling.

| Kind | Headers |
|---|---|
| Story | Story, Acceptance criteria, Design, Test plan, Implementation notes, Constraints, Out of scope |
| Tech ticket | Context, Prerequisites, Implementation notes, Test plan, Acceptance criteria, Constraints, Out of scope, Design, Handoff |
| Spike | Context, Question, Time box, Prerequisites, Procedure, Pass and fail criteria, Data to record, Decision, Deliverable, Acceptance criteria, Constraints, Out of scope |
| Test pass | Context, Prerequisites, Procedure, Expected results, Acceptance criteria, Constraints, Out of scope, Design, Handoff |
| Bug | Expected, Actual, Steps to reproduce, Evidence, Impact |

A story may end with a `Design notes` section that tooling appends from design review.

## Story

```
Title: <verb phrase, what the person can do>

## Story
As a <adult | child | guest | tablet viewer>,
I want <capability>,
so that <outcome that matters to them>.

## Acceptance criteria
- Given <state>, when <action>, then <observable result>.

## Design
<screen IDs, devices, draft links, or "No UI.">

## Test plan
<unit, integration and end-to-end tests, by level>

## Implementation notes
<files, contracts, decisions>

## Constraints
<what the change leaves untouched, as facts>

## Out of scope
<what this story does not cover>
```

- One person, one goal. When "and" joins two goals, the story is split.
- Each criterion is observable and testable. "Fast", "easy", "intuitive", "properly" and "etc." do not appear in a criterion. A number replaces them: "within 10 seconds".
- Criteria cover the unhappy path: empty, error, offline, wrong role, another household.
- Each criterion names the device: phone, tablet landscape or desktop.
- Each criterion later becomes a test name.
- A story with a screen sets `needs-design`, and the screenshot gate applies.

## Definition of ready

- The story format is complete and the criteria are written in Given, When, Then.
- Roles, devices and states are named.
- Out of scope is written.
- Dependencies are linked and done, or the slice is reordered.
- Drafts are agreed when the UI changes.
- Size is S or M. An L is split first.
- No open question blocks the first test. Open questions are listed with a recommendation.

An agent that finds an issue not ready stops and asks. It does not fill the gaps itself.

## Tech ticket

```
Title: <verb phrase>

## Context
<why the work exists; link the story or ADR>

## Prerequisites
<branch base, files, packages, completed dependencies>

## Implementation notes
1. <exact action>
2. <exact action>

## Test plan
<tests written first, each as a behaviour; then the exact command and the output that means success>

## Acceptance criteria
- <checkable condition>

## Constraints
- <what the change leaves untouched>

## Out of scope
<work this ticket does not cover>

## Design
<screen IDs and drafts, or "No UI.">

## Handoff
<report format from agent-workflow.md>
```

- Steps are numbered, one action each, with exact paths and commands.
- A step never says "as needed" or "appropriately".
- Constraints name what the agent leaves untouched.
- When a step needs a choice, the ticket makes the choice or tells the agent to ask.

## Spike

A spike answers one question inside a time box. The code is throwaway and is not merged into app code. The result note is the deliverable, and the Decision section names the work the answer unblocks or removes.

## Test pass

A test pass is a manual run on real devices or with real accounts. The tester is never the author of the code under test. The run records evidence for every case and does not fix defects. Defects become bugs.

## Bug

```
Title: <what is wrong, where>

## Expected
<observable>

## Actual
<observable>

## Steps to reproduce
<numbered, with device, browser and commit>

## Evidence
<screenshot or log line, no personal data>

## Impact
<who, how often>
```

A bug fix starts with a failing test that reproduces it.
