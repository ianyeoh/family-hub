---
mode: match
globs: ["apps/web/**", "packages/ui/**", "e2e/**"]
description: WCAG 2.2 AA rules and performance budgets
---

# Accessibility and performance

## Accessibility (WCAG 2.2 AA)

- Everything works by keyboard, in a logical tab order.
- A visible focus ring, 2 px or more with 3:1 contrast, on every focusable element.
- Dialogs: focus moves to the heading or first control on open and returns to the trigger on close. Escape closes. Tab stays inside.
- Icon-only buttons have an `aria-label`. Images have `alt` or are `aria-hidden`.
- Loading: the spinner is `aria-hidden`, its label sits in a `role="status"` element. Errors use `role="alert"`. Live regions announce real changes only.
- Calendars and tables use real `table` or `grid` roles with an `aria-label`.
- Every form field has a visible label and error text under it. Placeholder is not a label.
- The page has `lang`, one `h1`, no skipped heading levels.
- Zoom to 200% breaks nothing.
- Text over images is not used.
- axe runs in Playwright on each changed screen. Zero serious findings.

## Performance budgets

CI fails a PR that exceeds any budget. Raising a budget needs an ADR.

| Budget | Limit |
|---|---|
| Initial JavaScript, gzipped | 170 KB |
| Largest Contentful Paint, mid-range phone, 4G | 2.5 s |
| Interaction to Next Paint | 200 ms |
| Cumulative Layout Shift | 0.1 |
| Edit to visible on another device | 10 s |
| Lambda cold start, API | 1 s |
| Lambda bundle | 5 MB each |

- Lazy-load routes. Load the CRDT library only on screens that edit.
- The wall view runs 24 hours without a reload and without growing memory. Test it with a soak run before release.
- Images are sized to their slot and served as WebP or AVIF.
- Use the service worker for the app shell. Do not cache API data in it.
- Measure with Lighthouse CI on a throttled profile. Compare to the budget, not to your laptop.
