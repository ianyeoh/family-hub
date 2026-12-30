---
mode: match
globs: ["apps/web/**/*.tsx", "apps/web/**/*.css", "packages/ui/**/*.tsx", "packages/ui/**/*.css"]
description: AI slop signals versus human-crafted signals
---

# AI slop checklist

Run this on every draft and every built screen, as author and as reviewer. One hit is a finding. Fix it, or tell the repository owner why it stays.

## Slop signals

| Signal | Check |
|---|---|
| Generic gradient | Any gradient hero, glow, or purple-to-blue wash with no job |
| Emoji as icons | Any emoji in labels, buttons, headings or empty states |
| Placeholder-ish copy | "Welcome to your dashboard", "Manage your tasks effortlessly", lorem-like or vague text |
| Uneven spacing | A gap outside the 4, 8, 12, 16, 24, 32 scale, or two similar blocks spaced differently |
| Inconsistent radii | More than two corner radii, or one card rounder than its siblings |
| Decorative clutter | Shadows, borders, badges or icons that carry no information |
| Default-looking components | Unstyled browser controls, stock library look with no tokens applied |
| Unexplained states | A spinner with no label, an empty list with no next step, a colour with no legend, an error with no action |
| Card soup | Everything in a bordered card, nesting cards in cards |
| Icon-only mystery | A button with an icon the user cannot name and no label |
| Centred everything | Centre-aligned body text and forms where left alignment reads better |
| Fake data | Round numbers, "John Doe", every event the same length, all names equally short |
| Shouting | More than one primary action, bold everywhere, three accent colours |

## Human-crafted signals

- The screen answers one question, and its first element answers it. On the wall: what is happening today, and who is where.
- Real content shapes were tested: a long name, 20 events, a title that wraps, an empty week.
- Hierarchy is made with size and weight first, colour second.
- Spacing, radius, type and colour come from tokens and repeat exactly.
- Every control has a label, a focus ring, a pressed state and a disabled state.
- Copy names the thing: "Add a swimming lesson", not "Create new item".
- Empty, loading, error and offline are designed, not defaults.
- Whitespace is used to group. Lines and boxes are used rarely.
- The design is still clear in greyscale.
- It looks like it belongs to a family: warm, calm, readable at a glance. It does not look like an admin console.

## Review output

Write the result as: `slop hits: none` or a list of hits with screen and signal. A review that skips this check is incomplete.
