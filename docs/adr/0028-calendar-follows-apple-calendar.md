# 0028. Calendar follows Apple Calendar

Status: accepted
Date: 2027-01-02
Decided by: the repository owner

## Context

The Calendar screens and the Month calendar widget must match Apple Calendar in function and feel, with our own look. Builders and reviewers kept re-deriving which Apple behaviours to take. The parity work is issued in M3 Events (#267, #57, #58, #60, #62, #63, #87, #269 to #287). Apple's public guides were checked on 2027-01-02. A check on a real iPhone could not run (see Checked on a device).

## Options

| Option | For | Against |
|---|---|---|
| Copy every Apple behaviour | Nothing to argue about | Focus filters, invitee RSVP and Inbox have no use in a household. Multi-select and paste at a time cost more than they give |
| Design each screen from our own rules | Fits the household | Drifts from what people already know |
| Take Apple's behaviour, list each deviation here | One place to read. Reviewers check a list | Each deviation needs a line and a reason |

## Decision

Calendar screens follow Apple Calendar behaviour. This ADR lists each deviation.

Views and navigation

- Day and Week are hour grids. List stays as a view.
- Phone navigation is a drill: Month, then Day. There is no Year view and no multi-year browsing.
- Month has Today, previous and next month, and a month jump picker that lists 6 months before and 6 after.
- Today returns to today. Go to date is a date picker that jumps to any date.

Creating and editing

- Quick add uses our own small parser, for hand entry only. It reads English (Australia).
- Repeat has a full picker and the choices This event, This and future events, All events.
- Alerts use the extended offsets: 0, 5, 10, 15, 30, 60, 120, 1440, 2880 and 10080 minutes. Timed events take 5 rules and all-day events take 3.
- Date and time stay three full-width rows. Apple's behaviours for them are taken.
- Dated list items show in the calendar.
- Optional event fields show only when set: travel time, leave-by alert, attachments, video-call link, Show as (busy or free) and time zone.

Skipped

- Focus filters, alternate calendars, invitee RSVP, Inbox, haptics, multi-select and paste at a time.

Agents

- Every feature, including each optional field and the repeat choices, is reachable as an MCP tool. The quick-add parser is for hand entry only. An agent sends structured fields.

Scope

- Parity work lives in the Calendar milestone (M3 Events).
- The Month widget shows one month at a time (owner decision).

Known deviations from Apple

| Behaviour | Apple | Ours |
|---|---|---|
| Quick add `9-10` with no am or pm | Mac reads "Dinner at 6-7" | Not recognised, because it is ambiguous |
| Quick add suggestions | Shown in the event card above the title, needs Apple Intelligence on iPhone | Tappable chips, no network |
| Event sheet top bar | Close left, check to add at top right | Save at the bottom |
| Duplicate | Copy and paste | A Duplicate menu item |
| Create by touch and hold | Tap +. Mac also drags or double-clicks | Touch and hold or drag on an empty slot |
| Swipe paging on the phone day strip | Not documented | Kept as our choice |
| Detail in Day from 700 px | Side panel beside the grid | Side panel in Day, popover in Week. Month has a popover as our choice |
| Undo of a move or delete | System shake and Command-Z only | A snackbar with Undo |
| Repeat values Every 2 Weeks, Every Year | Not documented | Kept |
| Repeat choice labels | "Delete Only This Event", "Delete All Future Events", "Delete All" | This event, This and future events, All events |

## Checked on a device

The check on a real iPhone (Device Farm, iPhone 17 on iOS 26.3.1 and iPhone 16 Plus on iOS 18.3.1) failed. Apple restricts its own apps on those devices, so Calendar did not launch. No behaviour is confirmed or found different on a device. Each one stays as checked against Apple's guides. Of 39 behaviours compared with Apple's published pages, 19 are confirmed, 5 differ and 15 are not found in any page. The behaviours that are not found, such as swipe paging, touch and hold, and the alert list beyond 5 minutes, are our choices until a person checks them on a device.

## Consequences

- A builder or reviewer reads this list instead of re-deriving Apple behaviour. A new deviation needs a row here in the same change.
- `docs/steering/ui-ux.md` holds the rule that calendar screens follow Apple Calendar.
- Touch behaviours that are not documented stay open until a person checks them on an iPhone or iPad, or on a Mac with Simulator. Revisit then and update the table.
- Quick add and the Repeat choices each need a structured equivalent in the MCP tools.
