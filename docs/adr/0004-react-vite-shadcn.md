# 0004. Use React, Vite and shadcn/ui for the front end

Status: accepted
Date: 2026-12-30
Decided by: the repository owner

## Context

The wall view and the editor are custom screens. The app sits behind sign-in, so server rendering adds nothing. Raised in #74.

## Options

| Option | For | Against |
|---|---|---|
| React, Vite, TypeScript | Largest ecosystem, mature PWA plugin, works well with Playwright | More boilerplate, easy to over-build state |
| SvelteKit | Small bundles, simple reactivity | Fewer calendar components and fewer people who can help |
| Vue, Nuxt | Gentle learning curve | No clear advantage here |

## Decision

React, Vite and TypeScript with no server rendering. Components come from shadcn/ui (Radix and Tailwind). Calendar grids are built in-house with date-fns and rrule. Icons come from lucide-react.

## Consequences

An old tablet may run JavaScript slowly. Keep the wall view light and test it on a real tablet early.
