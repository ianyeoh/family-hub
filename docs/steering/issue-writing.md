---
mode: manual
description: Writing stories, tech tickets and bugs
---

# Writing issues

Two kinds: a story (user value) and a tech ticket (work an agent can execute with no guessing).

## Story

```
Title: <verb phrase, what the person can do>
As a <adult | child | guest | tablet viewer>
I want <capability>
So that <outcome that matters to them>

Acceptance criteria
- Given <state>, when <action>, then <observable result>.

Out of scope
- <what this will not do>

UI
- Needs drafts: yes | no   (yes means the screenshot gate applies)

Size: S | M | L
```

- One person, one goal. If "and" joins two goals, split it.
- Each criterion is observable and testable. Banned in a criterion: "fast", "easy", "intuitive", "properly", "etc.". Give a number: "within 10 seconds".
- Cover the unhappy path: empty, error, offline, wrong role, another household.
- Name the device: phone, tablet landscape, desktop.
- Each criterion later becomes a test name.

## Definition of ready

- Story format is complete and criteria are written in Given, When, Then.
- Roles, devices and states are named.
- Out of scope is written.
- Dependencies are linked and done, or the slice is reordered.
- Drafts are agreed if the UI changes.
- Size is S or M. An L is split first.
- No open question that blocks the first test. Open questions are listed with a recommendation.

An agent that finds an issue not ready stops and asks. It does not fill the gaps itself.

## Tech ticket

```
Title: <verb phrase>
Why: <one line, links the story or ADR>
Starting point: <branch base, files, packages>
Steps
1. <exact action>
2. <exact action>
Tests to write first
- <test name as a behaviour>
Commands
- <exact command and the output that means success>
Done when
- <checkable condition>
Do not
- <the tempting wrong move>
Report back
- hand-off format from agent-workflow.md
```

- Steps are numbered, one action each, with exact paths and commands.
- A step never says "as needed" or "appropriately".
- State what the agent must not touch.
- If a step needs a choice, the ticket makes the choice or tells the agent to ask.

## Bug

```
Title: <what is wrong, where>
Expected: <observable>
Actual: <observable>
Steps to reproduce: <numbered, with device, browser, commit>
Evidence: <screenshot or log line, no personal data>
Impact: <who, how often>
```

A bug fix starts with a failing test that reproduces it.
