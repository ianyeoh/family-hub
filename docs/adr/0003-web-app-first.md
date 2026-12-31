# 0003. Build a web app first, native later

Status: accepted
Date: 2026-12-30
Decided by: the repository owner

## Context

The wall tablet is an iPad or an Android tablet, and phones and desktops also edit. There is no app-store budget. Raised in #74.

## Options

| Option | For | Against |
|---|---|---|
| PWA first | One codebase, no store review, updates ship on deploy | No device calendar access. iOS push only from the Home Screen |
| Native (Swift, Kotlin) | Best push and device calendars | Two codebases, store fees |
| Cross-platform (Flutter, React Native, Capacitor) | One codebase with store presence | Store accounts, plus a second UI stack or an extra build step |

## Decision

The MVP is a PWA. A native Apple app follows, then a native Android app. UI and logic stay in shared packages so a native app can reuse them.

## Consequences

Browser floor is iPadOS 16.4 for Home Screen push and wake lock. Wrap the web app with Capacitor if the web cannot meet a need.
