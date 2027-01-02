# Documentation index

All documentation lives here. Add every new document to this list in the same change.

| Path | Holds |
|---|---|
| `steering/` | The agent ground rules. The single source of truth. Index in `steering/README.md` |
| `adr/` | One short record per decision. Rules and index in `adr/README.md` |
| `adr/0028-calendar-follows-apple-calendar.md` | The calendar decisions: Apple Calendar behaviour, each deviation, what is skipped and the MCP rule |
| `adr/0029-two-roles.md` | The two roles and the end of the event ownership rule of ADR 0017 |
| `adr/0031-mcp-transport-and-edit-path.md` | The MCP transport, the server-side edit path and the search approach |
| `contracts/CONTRACTS.md` | The shared names, shapes, routes, keys and resource names that every issue follows |
| `spikes/` | Result notes of the spikes, one file per spike. See [spikes](spikes/) |
| `spikes/FH-26-compare-yjs-loro-scripted-clients.md` | Result of the Yjs and Loro comparison on scripted clients |
| `spikes/FH-111-lambda-append-cold-start-2000-events.md` | Result of the append and compaction timing with a 2,000-event calendar |
| `spikes/mcp-authoring.md` | Result of the MCP edit and transport spike: local timings, bundle sizes and what still needs a deploy |
| `design/layout.md` | The single-column layout pattern, its sizes, what is allowed inside a row and the apps it draws on |
| `design/personal-view.md` | What a member's own phone or tablet shows: Today, Calendar, Lists, Settings, alerts, first run, Protect my view and the two Today views, Mine and Everyone. Drafts: `design/screens/U25/` |
| `design/weather-widget.md` | The Weather widget: what Apple's widget does per size, what is adopted and skipped, layout per size, data, location, refresh, units, tap sheet, states, accessibility and acceptance criteria. Drafts: `design/screens/U6/widget-weather-sizes`, `widget-weather-sizes-phone`, `widget-weather-states` |
| `design/widget-resize.md` | How Today widgets are resized by drag, how their layout follows their size, the conflict rules and the acceptance criteria. It also holds the Schedule filters, list view and clash list. Drafts: `design/screens/U6/widget-<type>-resize`, `widget-schedule-filters`, `widget-schedule-clash` |
| `design/rich-lists.md` | Optional item fields (quantity, unit, category, assignee, due date, link, price, flag), per-list settings, quick add, merging, suggestions, totals and the MCP tools. Drafts: `design/screens/U12/rich-*` |
| `design/roles.md` | The two roles, what an admin adds, and how a member protects their own view |
| `design/theming.md` | How light, dark and member colours are applied and tested |
| `design/screens/` | Screen drafts per screen, and `REPLAN.md` |
| `ui-drafts/<change>/` | Approved draft screenshots per UI change |
| `testing/manual/` | Manual test cases. Start from `testing/manual/0000-template.md` |
| `testing/runs/<date>-<commit>/` | Evidence screenshots and summary of a manual run |
| `testing/runs/README.md` | Naming of run folders and evidence files |
| `testing/strategy.md` | Which layers test each MVP story and where those tests live |
| `testing/device-matrix.md` | The real devices, orientations and settings for the release run |
| `testing/release-checklist.md` | The checks run before each release |
| `testing/manual/SMOKE-001-open-today.md` | Smoke case: open the app URL |
| `testing/manual/SMOKE-002-sign-in-password.md` | Smoke case: sign in with a username and password |
| `testing/manual/SMOKE-003-event-appears-on-second-device.md` | Smoke case: an event reaches a second device |
| `testing/manual/SMOKE-004-offline-notice.md` | Smoke case: offline notice and disabled event edit |
| `testing/manual/SMOKE-005-list-edit-offline.md` | Smoke case: offline list item reaches a second device |
| `testing/manual/F3-sign-in.md` | Manual cases for sign-in, sign-out, password manager fill and lockout |
| `testing/manual/F1-create-household.md` | Manual cases for creating a household and picking a member colour |
| `testing/quarantine.md` | Quarantined flaky tests, each with issue, owner and date |
| `operations/teardown.md` | How to remove the stacks and what data is retained |
| `operations/deploy.md` | How to preview changes and deploy by hand, and the deferred pipeline design |
| `operations/manual-deploy.md` | How the dev stage is deployed by hand: the order, the publish script and the Palisade checks |
| `operations/commit-signing.md` | How a developer sets up SSH commit signing |
| `operations/ci.md` | The CI jobs, their commands and which issue adds each |
| `operations/dependency-updates.md` | The Monday update schedule, the merge policy, the audit gate and what to do when it fails |
| `operations/secret-scanning.md` | How to install gitleaks, the pinned version and what to do after a leak |
| `operations/migrate-roles.md` | How to rename the stored roles to `admin` and `member`, the order with the deploys and what stops the run |
| `operations/founding-invite.md` | How an operator creates the invite for the first household |
| `operations/restore-drill.md` | How to run the DynamoDB point-in-time restore drill, what a failure means and the results table |
| `operations/create-latency.md` | How document create latency is measured, the laptop figures, the open Lambda run and the switch to markers |
| `operations/mcp.md` | How requests to the MCP and OAuth routes are authorised and what the authorizer costs |
| `operations/palisade.md` | The Palisade slats that can touch this project and what the project does about each |
