# Test strategy

Maps each MVP story to the layers that test it and to the folders where those tests live. Rules for each layer are in `docs/steering/testing.md` and `docs/steering/manual-testing.md`. Folder names follow section 14 of `docs/contracts/CONTRACTS.md`.

A `describe` block carries the story id: `describe('F11 shared lists', ...)`. A manual case carries it in `id` and `story`.

## Layer folders

| Layer | Folder | File name |
|---|---|---|
| unit | next to the subject | `<subject>.test.ts`, `<subject>.test.tsx` |
| property | next to the subject | `<subject>.property.test.ts` |
| integration | next to the subject | `<subject>.integration.test.ts` |
| isolation | `apps/api/src/isolation/` | `<resource>.isolation.test.ts` |
| infra | `infra/test/` | `<name>-stack.test.ts` |
| e2e | `e2e/tests/` | `<feature>.spec.ts`, offline cases in `<feature>-offline.spec.ts` |
| manual | `docs/testing/manual/` | `<story-id>-<slug>.md`, smoke cases `SMOKE-<nnn>-<slug>.md` |
| device | `docs/testing/manual/`, run per `release-checklist.md` | same files as manual, on the devices in `device-matrix.md` |

Evidence of a manual or device run goes to `docs/testing/runs/<YYYY-MM-DD>-<commit>/`.

## Stories

| Story | Behaviour | Layers |
|---|---|---|
| F1 | Household and member profiles | unit, integration, e2e |
| F2 | Invite a second adult by link | unit, integration, isolation, e2e |
| F3 | Same sign-in on phone and tablet | integration, e2e, manual |
| F4 | One-time tablet setup | unit, integration, isolation, e2e, manual, device |
| F6 | Offline and last-updated indicators | unit, e2e, manual, device |
| F9 | Create, edit, move and delete events | unit, property, integration, e2e, manual |
| F10 | Tablet view of today and the week | e2e, manual, device |
| F11 | Shared lists, writable offline | unit, property, integration, e2e, manual |
| S1 | Merged view of two adults' calendars | unit, integration, e2e |
| S2 | Two-way outside calendar sync, Apple Calendar first | unit, integration, manual |
| S4 | A second adult edits own events | integration, isolation, e2e |
| S5 | Quick add to a grocery list | unit, e2e, manual |
| S12 | Choose which calendars show on the tablet | unit, integration, e2e |
| S13 | Reminders for events that matter | unit, integration, manual, device |
| S17 | Edit from a phone | e2e, manual |
| C1 | Concurrent editing and offline merge | property, integration, e2e, manual, device |

- S2 runs against recorded provider fixtures in CI, in the order Apple Calendar, ICS, Google. Live checks use a test calendar or feed only.
- Infra tests are not tied to a story. They cover the stacks listed in `docs/contracts/CONTRACTS.md`.
