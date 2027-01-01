---
mode: match
globs: ["apps/web/**/*.tsx", "apps/web/**/*.css", "packages/ui/**/*.tsx", "packages/ui/**/*.css"]
description: Rules for UI text: labels, empty states, errors, confirmations
---

# UI copy

Default is no text. Add a string only when a person would be stuck or misled without it. Real calendar and task apps use a noun for a label, a verb for a button, one line for an empty state and one or two sentences for an error. They never explain the design or the benefit of a feature.

## Rules

| # | Rule |
|---|---|
| C1 | A string exists only if its absence leaves a person stuck or misled. |
| C2 | Labels, tabs, rows and field names are nouns. Buttons are verbs or verb and noun, 1 to 3 words. |
| C3 | Empty state: one line saying what is empty, plus one action when the person can act. A screen that cannot add says where to add. |
| C4 | Error: what happened, then what to do, in at most two short sentences. Failures use "Could not ...". |
| C5 | Offline and stale: state the condition and the relative time (C16). Do not describe how sync works and do not reassure. |
| C6 | Destructive confirm: a question naming the object, one line on the consequence when it is not obvious, the verb button, and Cancel. |
| C7 | A subtitle under a title only when it adds a fact the title lacks (a date, a count, a name). |
| C8 | Never explain colour, shape, layout or why the design is this way. |
| C9 | No "so", "because", "which means" or "in order to" in product text. A cause appears only inside an error. |
| C10 | No "please", "sorry", "oops", "just", "simply", "easily", exclamation marks or emoji. |
| C11 | One word per concept: "connection" (not wifi), "household" (not home or family plan), "Cancel" (not Keep or Dismiss). |
| C12 | Digits for numbers: "2 events". Clock times only for events: "9:12 am". |
| C13 | Help steps stay, one short line each. They are instructions, not explanations. |
| C14 | Draft annotations name the state and nothing else. |
| C15 | A count of list items is "<n> items", "1 item" for one, and no count text for zero. Never "to get", "to do", "left" or "open". `formatItemCount` in `packages/ui` writes it. |
| C16 | A freshness stamp reads "Last updated <relative time>": "just now" under a minute, then "2 minutes ago", "1 hour ago", "yesterday" and "3 days ago", rounded down to the largest unit. `formatLastUpdated` in `packages/ui` writes it. Never an absolute time such as "Updated 9:40 am". |

## Examples

| Do not write | Write |
|---|---|
| Everyone gets a colour, a shape and an initial, so the plan reads at a glance. | (nothing) |
| Nothing planned today. Events for everyone in the family show here. Add the first one. | No events today. [Add event] |
| We could not load your lists. Check the wifi, then try again. Lists you opened before are kept on this device. | Could not load lists. Check your connection. [Try again] |
| Keep event | Cancel |
| Your changes are saved on this device and will sync when you are back. | Changes sync when you are back online. |

## Review

Before a draft or built screen goes to review, read every string aloud and delete any that fails C1. A string that explains, reassures or sells is a finding under `ui-ai-slop-checklist.md`.
