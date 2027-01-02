# family-hub: CONTRACTS (shared names and shapes)

Every issue writer and every implementer follows this file. If an issue needs a name or shape that is not here, add it here first (one PR to this file), then use it. Where this file and an issue disagree, this file wins. Sources: TECH-OPTIONS.md (D1 to D12), PLAN.md, AWS-CONVENTIONS.md, repo steering (`docs/steering/architecture.md`, `aws-cdk.md`, `code-quality.md`).

Status words: **DECIDED** is final. **OPEN** has a recommendation; use the recommendation until the repository owner says otherwise.

Overrides of earlier text (this file wins):
- D12.3 put members and colours in a CRDT `household` document. **Decided: no.** Members, profiles, lists metadata and devices are plain DynamoDB items changed over REST. Only the calendar and each list's items are CRDT documents.
- D12.3 named a per-event `hideFromWall` field. **Decided: dropped.** Hiding is per calendar (`ConnectedCalendar.showOnWall`, story S12).
- D3.1 said the HTTP API checks the JWT. **Decided:** the `api` Lambda verifies both JWTs and device tokens in one Hono middleware (`aws-jwt-verify` for Cognito), so one code path handles both principals.

---

## 1. Monorepo

pnpm workspaces, Node 26, TypeScript strict, ESM. Scope `@family-hub/*`. `.nvmrc` holds `26`; `engines` is `>=26 <27`.

| Folder | Package | Holds | May import |
|---|---|---|---|
| `apps/web` | `@family-hub/web` | React + Vite PWA: screens, routing, service worker, push, IndexedDB glue | `ui`, `api-client`, `core` |
| `apps/api` | `@family-hub/api` | Lambda handlers: Hono API, authorizers, dispatchers, workers, audit, purge | `db`, `connectors`, `core` |
| `packages/core` | `@family-hub/core` | Domain types, Zod schemas (API contract), rules, recurrence, time zones, permissions, ID helpers, document model (only package that imports Yjs), messages | nothing in the workspace |
| `packages/db` | `@family-hub/db` | Key builders, item mappers, typed queries, document store (updates, snapshots) | `core` |
| `packages/connectors` | `@family-hub/connectors` | `google/`, `caldav/`, `ics/`, each behind the `Connector` interface | `core` |
| `packages/api-client` | `@family-hub/api-client` | Typed `fetch` client built from the `core` schemas; `fetch` is injected | `core` |
| `packages/ui` | `@family-hub/ui` | shadcn/ui components, design tokens, theming | `core` |
| `infra` | `@family-hub/infra` | CDK app, stage config, assertion tests | nothing at runtime |
| `e2e` | `@family-hub/e2e` | Playwright specs, fixtures, approved screenshots | `core`, `api-client` |
| `tools` | `@family-hub/tools` | CI checks, screenshot renderer, deploy account check. `.mjs` scripts tested with `node --test` (`pnpm test:tools`); not TypeScript. TypeScript config is read by `tsx` (`pnpm --filter @family-hub/infra exec tsx`) | `core` |
| `docs` | none | all documentation, ADRs, UI drafts, spike notes, manual test cases and run evidence | none |

- DECIDED: `packages/api-client` is the one package beyond the steering list. Reason: `core` may not use `fetch`, and a native app must reuse the client. Its ADR (`docs/adr/`) is part of the scaffold issue.
- Direction: `apps/web` -> `ui`, `api-client` -> `core`. `apps/api` -> `db`, `connectors` -> `core`. `apps/web` never imports `db` or `connectors`. `apps/api` never imports `ui` or `api-client`. `dependency-cruiser` enforces it.
- `infra` imports nothing from `apps/` or `packages/`. Test-only exception, decided in FH-30 with its own ADR: `infra/test/**` -> `packages/db`.
- Each package has one public entry `src/index.ts`. Nothing imports another package's inner files. One extra `testing` subpath for `core` and for `connectors`: `@family-hub/core/testing` and `@family-hub/connectors/testing` export test builders and fakes.
- Folders named in this file (create them where the owner issue says): `packages/core/src/config/` (constants, section 2), `packages/core/src/domain/` (types, `role.ts`), `packages/core/src/documents/`, `packages/core/src/recurrence/`, `packages/core/src/sync/` (pure sync functions `diffEventFields` FH-84 and `mergeEventFields` FH-85; no clock, no network), `packages/core/src/jobs/job-message.ts` (`JobMessageSchema`), `packages/core/src/messages/`, `packages/db/src/keys/`, `packages/db/src/documents/`, `apps/web/src/sync/`, `apps/web/src/documents/`, `apps/web/src/config/load-web-config.ts`, `apps/web/src/components/app-nav.tsx` (`AppNav`, items "Today" `/`, "Calendar" `/calendar` from FH-50, "Lists" `/lists` from FH-65; the shell renders it).
- `core` has no AWS SDK, no DOM, no `fetch`, no `Date.now()`. Functions take a `Clock` (`{ now(): IsoInstant }`) and an `IdGenerator`.
- Root files: `package.json`, `pnpm-workspace.yaml`, `tsconfig.base.json`, `eslint.config.js`, `vitest.config.ts`, `.github/workflows/`.
- Docs layout: `docs/README.md` (index), `docs/adr/`, `docs/steering/`, `docs/ui-drafts/<change>/`, `docs/testing/manual/` (manual cases, template `0000-template.md`), `docs/testing/runs/` (run evidence), `docs/spikes/` (spike result notes, `FH-NN-<slug>.md`), `docs/operations/teardown.md`, `docs/contracts/CONTRACTS.md` (a copy of this file, added by the docs skeleton issue).
- Root scripts: `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm test:tools`, `pnpm test:integration`, `pnpm build`, `pnpm e2e`, `pnpm cdk:synth`, `pnpm cdk:diff`.

## 2. Naming rules

| Thing | Rule | Example |
|---|---|---|
| File | kebab-case of its main export; one concept per file | `recurrence-expander.ts` exports `expandRecurrence` |
| Forbidden file names | `utils`, `helpers`, `common`, `types`, `misc`, `index` (except package entry) | |
| React component | PascalCase export, kebab-case `.tsx` file | `event-card.tsx` exports `EventCard` |
| Screen component | `<Name>Screen`, folder `apps/web/src/screens/<name>/` | `today-screen.tsx` exports `TodayScreen` |
| Hook | `use` + PascalCase, file `use-<name>.ts` | `use-calendar-document.ts` exports `useCalendarDocument` |
| Type, interface | PascalCase, no `I` prefix, no `Type` suffix | `CalendarEvent` |
| Zod schema | `<TypeName>Schema`; the type is inferred from it | `CreateListRequestSchema` |
| Function | camelCase verb first; effects use a verb | `saveEvent`, `sendReminder`, `isOverdue` |
| Constant | UPPER_SNAKE with unit when needed | `REMINDER_HORIZON_DAYS = 56` |
| Boolean | reads as a question | `isDeleted`, `hasPin` |
| Test | next to the subject, `<subject>.test.ts` | `recurrence-expander.test.ts` |
| Route file | `apps/api/src/routes/<resource>.ts`, exports `<resource>Routes` | `lists.ts` exports `listsRoutes` |
| Lambda entry | `apps/api/src/functions/<function-name>.ts`, exports `handler` | `reminder-sender.ts` |
| Domain words | `Household`, `Member`, `Profile`, `CalendarEvent`, `List`, `ListItem`, `Reminder`, `CalendarConnection`, `Device`. Never `User` for a person (a `User` is only a Cognito login id), never `Person`, `Family`, `Task`, `Appointment` | |
| Spelling | `colour` in code and UI text (en-AU) | `Profile.colour` |
| Abbreviations | only `id`, `url`, `ics`, `crdt`, `tz` (time zone field), `hh` in keys and IDs, `rrule` | |

- JSON fields: camelCase. Enum values: lower-case with underscore (`needs_reauth`). Query params: camelCase.
- No comments in any file (code-quality steering). No `eslint-disable`, `@ts-ignore`, `TODO`.
- Function size, parameters and file size: per steering (20 lines, 3 params, 200 lines).

### 2.1 Constants

One file per group in `packages/core/src/config/` unless a path is given. Values are final; an issue that needs another value changes this table first.

| Group | Constants |
|---|---|
| Tablet (`tablet.ts`, FH-58) | `IDLE_RETURN_SECONDS = 120`, `DIM_START_HOUR = 22`, `DIM_END_HOUR = 6`, `STALE_WARNING_MINUTES = 2`, `STALE_ERROR_MINUTES = 15` |
| PIN and pairing (FH-57, FH-100, FH-101) | `PIN_MIN_DIGITS = 4`, `PIN_MAX_DIGITS = 6`, `ADMIN_CONFIRMATION_MINUTES = 5`, `PIN_MAX_FAILURES = 5`, `PIN_LOCKOUT_MINUTES = 5`, `PAIRING_TTL_MINUTES = 10`, `PAIRING_POLL_SECONDS = 10`, `DEVICE_NAME_MAX_LENGTH = 40` |
| Lists (FH-65) | `LIST_TITLE_MAX_LENGTH = 60`, `LIST_ITEM_TITLE_MAX_LENGTH = 200` |
| Reminders (FH-69 to FH-73, FH-92) | `REMINDER_HORIZON_DAYS = 56` (replaces `REMINDER_LOOKAHEAD_HOURS`), `REMINDER_CATCHUP_MINUTES = 10`, `ALL_DAY_REMINDER_TIME = '08:00'`, `REMINDER_BANNER_MINUTES = 10`, `REMINDER_TOPUP_LEAD_DAYS = 7` |
| Household and auth (FH-30, FH-38, FH-39) | `ROLES = ['admin', 'member'] as const` (`packages/core/src/domain/role.ts`), `MEMBER_LIMIT = 20` (people who are not removed), `INVITE_EXPIRES_HOURS_MIN = 1`, `INVITE_EXPIRES_HOURS_MAX = 168`, `INVITE_EXPIRES_HOURS_DEFAULT = 72`, `AUTH_SESSION_VALIDITY_MINUTES = 5`, `AVATAR_MAX_BYTES = 2000000` |
| Event form limits (FH-47; FH-78 imports them) | `MAX_TITLE_LENGTH = 100`, `MAX_LOCATION_LENGTH = 200`, `MAX_NOTES_LENGTH = 2000` |
| Google sync (FH-77, FH-78, FH-81) | `SYNC_WINDOWS_LOOKBACK = 12`, `SYNC_POLL_INTERVAL_MINUTES = 10`, `SYNC_RETRY_MINUTES = 5`, `SYNC_LEASE_SECONDS = 150`, `SYNC_STALE_MINUTES = 30`, `SYNC_FAILURE_LIMIT = 3` |
| Google two-way (FH-82, FH-83) | `GOOGLE_CHANNEL_RENEW_BEFORE_HOURS = 24`, `GOOGLE_REQUESTS_PER_MINUTE_PER_USER = 600`, `GOOGLE_BACKOFF_BASE_SECONDS = 30`, `GOOGLE_BACKOFF_MAX_SECONDS = 900`, `HUB_CHANGE_LEASE_RESEND_SECONDS = 5`, `HUB_CHANGE_LEASE_RESEND_MAX = 5` |
| Documents (FH-42, FH-43, FH-44, FH-157) | `DOCUMENT_UPDATES_PER_MINUTE = 120`, `COMPACTION_UPDATE_THRESHOLD = 200`, `UPDATE_TTL_AFTER_COMPACTION_SECONDS = 259200`, `CATCH_UP_PAGE_MAX_BYTES = 4000000`, `MAX_OCCURRENCES_PER_EXPANSION = 366` |
| Realtime (FH-46) | `POLL_INTERVAL_SECONDS = 120` |
| Google scopes (FH-75) | `GOOGLE_CONNECT_SCOPES = ['openid', 'email', 'https://www.googleapis.com/auth/calendar.events', 'https://www.googleapis.com/auth/calendar.calendarlist.readonly']` |

- `packages/core/src/config/tablet.ts` holds the tablet group. The id helper `googleEventIdFor` is in section 4.

## 3. CDK stacks

One app `infra/bin/family-hub.ts`, stage from `-c stage=dev`. Config in `infra/config/stages.ts`: `{ account, region, monthlyCapUsd, alertEmail, webOrigin, logRetentionDays }`. `prod` throws at synth. Stack file: `infra/lib/<name>-stack.ts`, class `<Name>Stack`, id `FamilyHub-<stage>-<Name>`.

Deploy order and what each owns:

| # | Stack name (dev) | Stateful | Owns | Depends on |
|---|---|---|---|---|
| 1 | `FamilyHub-Dev-Budget` | no | AWS Budget `family-hub-dev-monthly` (tag filter `project=family-hub`, $10, alerts 50/80/100% to `<owner-email>`) | none |
| 2 | `FamilyHub-Dev-Web` | no (distribution RETAIN) | S3 bucket `web` (name CDK-generated, output `WebBucketName`; OAC only), CloudFront distribution (default behaviour -> `web` bucket, security headers policy). The `/api/*` behaviour (HTTP API origin, no caching) and `config.json` (`RuntimeConfig`, written with `BucketDeployment` and `Source.jsonData`) arrive in FH-32 | none at creation; Api from FH-32 (the `/api/*` origin takes the Api endpoint), so deploy order becomes Budget, Data, Auth, Realtime, Api, Web (Web reads the Realtime hosts and the user pool id) |
| by hand | `FamilyHub-Dev-GithubOidc` | no | GitHub OIDC roles `family-hub-dev-github-deploy` and `family-hub-dev-github-diff`. Deployed by hand, never by the pipeline. Outputs `DeployRoleArn`, `DiffRoleArn` | none |
| 3 | `FamilyHub-Dev-Data` | yes | DynamoDB table `family-hub-dev-main` (on-demand, stream NEW_AND_OLD_IMAGES, PITR, deletion protection, RETAIN, TTL attribute `ttl`); S3 bucket `documents` (daily gzip copies of the snapshot chunks, avatars; RETAIN, public access blocked); S3 bucket `exports` (nightly DynamoDB export, 30-day expiry; RETAIN) | Budget |
| 4 | `FamilyHub-Dev-Auth` | yes | Cognito user pool `family-hub-dev`, Google identity provider, hosted domain prefix `family-hub-dev`, app client `web` (no secret), SSM parameter names for Google client id and secret | Budget |
| 5 | `FamilyHub-Dev-Realtime` | no | AppSync Events API `family-hub-dev-events`, namespace `household`, Lambda authorizer | Data, Auth |
| 6 | `FamilyHub-Dev-Api` | no | HTTP API; Lambdas `api`, `dispatcher`, `worker`, `reminder-dispatcher`, `reminder-sender`, `reminder-topup`, `audit`, `purge` (R2, not built in the MVP), `export-nightly`; SQS `jobs` and `reminder-send` with dead-letter queues; EventBridge Scheduler: `dispatch-5min` (rate 5 minutes -> `dispatcher`), `reminder-1min` (rate 1 minute -> `reminder-dispatcher`), `reminder-topup-daily` (`cron(0 3 * * ? *)` UTC -> `reminder-topup`), `purge-daily` (R2), `export-daily`; log groups (30 days); SNS topic `family-hub-dev-alarms` with one email subscription to `config.alertEmail`, created by FH-62 in this stack; `ApiAlarms` construct (FH-62) takes the list of Lambdas and queues | Data, Auth, Realtime |

- Physical names: `family-hub-dev-<resource>`; Lambda names `family-hub-dev-<function>`. Anything else: CDK-generated.
- Rules that apply to all stacks: tags from the steering, no NAT, no WAF, no provisioned capacity, no IAM `*` actions, log retention 30 days, `cdk-nag` on.
- Spike stacks, temporary, destroyed in the issue that creates them: `FamilyHub-Dev-SpikeRealtime` (FH-28), `FamilyHub-Dev-Spike33-Append` and `FamilyHub-Dev-Spike33b-AppendLog` (#33, note `docs/spikes/FH-111-lambda-append-cold-start-2000-events.md`).
- Two-pass for the Cognito callback: `Auth` first deploys with `https://localhost:5173/auth/callback` only. After `Web` exists, put its origin in `stages.ts` `webOrigin` and redeploy `Auth` (client callback and logout URLs: `<webOrigin>/auth/callback`, `<webOrigin>/signed-out`).
- SSM Parameter Store paths (SecureString unless marked plain): `/family-hub/dev/google/client-id` (plain), `/family-hub/dev/google/client-secret` (written by the FH-23 spike), `/family-hub/dev/vapid/public-key` (plain), `/family-hub/dev/vapid/private-key`, `/family-hub/dev/vapid/subject` (plain; value is the CloudFront `https://` URL of the web stack, never a personal address), `/family-hub/dev/connections/<hhId>/<connectionId>/credential` (an OAuth refresh token or an app-specific password; ADR 0027), `/family-hub/dev/spike/google/<member>-refresh-token` (`<member>` is `member1` or `member2`; spike only, deleted by FH-25). Lambda roles are scoped to the exact prefixes they need.
- Google client secret at runtime: Secrets Manager `family-hub-dev/google-client-secret` (a Cognito provider cannot resolve `ssm-secure`). The client id stays in SSM `/family-hub/dev/google/client-id`. One Google client serves sign-in and calendar linking. FH-31 checks that the SSM parameters FH-23 stored exist and creates the Secrets Manager secret.
- Stack outputs (names): `TableName`, `DocumentsBucketName`, `UserPoolId`, `UserPoolClientId`, `CognitoDomain`, `RealtimeHttpHost`, `RealtimeRealtimeHost` (host names without `https://`), `ApiEndpoint`, `WebOrigin`, `WebBucketName`, `DeployRoleArn`, `DiffRoleArn`.
- `config.json` (`RuntimeConfig`) is written by the Web stack. `cognitoUserPoolId` and `cognitoClientId` come from the Auth stack; `realtimeHttpHost` and `realtimeRealtimeHost` (`httpDns` and `realtimeDns` of the Events API, bare host names) come from the Realtime stack. `apiBaseUrl`, `cognitoDomain` and `vapidPublicKey` stay empty until their owners fill them. A test reads the written file and fails if a realtime host or the user pool id is missing.
- OPEN: budget kill-switch Lambda (D3.4). Recommendation: skip in the MVP; alerts only (matches the steering).
- DECIDED: Lambda runtime `nodejs26.x`, `arm64`, 1,769 MB for `worker` (compaction, ADR 0017) and for the `projector` of #185; 512 MB for `api` and `audit`; 256 MB for the rest.

## 4. IDs, time and formats

| Item | Format |
|---|---|
| Entity ID | `<prefix>_<ULID>` (26 chars, Crockford, uppercase), made by `newId(prefix)` in `core` using the injected clock and random source |
| Prefixes | `hh` household, `mem` member, `evt` event, `lst` list, `itm` list item, `rr` reminder rule, `con` calendar connection, `dev` device, `inv` invite, `cli` client install |
| Reminder ID | `rem_<first 20 hex chars of sha256(eventId + "|" + occurrenceKey + "|" + memberId + "|" + offsetMinutes)>` (deterministic, so a rebuild never duplicates) |
| Document ID | calendar: `cal`. List: the list id (`lst_...`) |
| User id | the Cognito `sub` (a `User` is a login only) |
| Secrets | invite token and device token: 32 random bytes, base64url (43 characters). Stored only as hex sha256 of the base64url part; for a device token the `fhd_` prefix is removed before hashing. Device token is sent as `fhd_<token>` |
| Instant | `IsoInstant`: `YYYY-MM-DDTHH:mm:ss.sssZ`, always UTC with `Z`, always milliseconds |
| Local date | `LocalDate`: `YYYY-MM-DD` |
| Local time | `LocalTime`: `HH:mm` (24-hour) |
| Time zone | `TimeZoneId`: IANA name (`Australia/Sydney`), never an offset |
| Timed event | `startUtc`, `endUtc` (instants) plus `tz` (the zone the person meant). Recurrence is expanded in `tz` so 8:00 stays 8:00 across daylight saving |
| All-day event | `startDate`, `endDate` (inclusive local dates), no `tz`, no instants |
| Occurrence key | timed: the original `startUtc`. All-day: the original `startDate`. Used as `RecurrenceId` |
| Colour | `MemberColour`: `#rrggbb`, lower-case hex, any value that passes the member colour rules (section 4.2). One stored value serves both themes |
| Locale | `en-AU`. Week starts per `Household.weekStartsOn` (default `1`, Monday) |
| Binary on the wire | base64 (standard alphabet, padded) in JSON fields named `update`, `snapshot`. `snapshot` is the raw Yjs state; stored snapshots are gzip chunks |
| Money, counts | not used in the MVP |

- Server stores UTC. The household home zone is `Household.homeTz`; the tablet shows events in it, other devices in the viewer's zone. An event entered on a phone in another zone is saved in the home zone; there is no zone picker in the MVP (R2).
- Clock and time zones are never read inside `core`; pass them in.
- Id helper `googleEventIdFor(eventId)`: the first 32 hex characters of sha256 of the event id, lower-case. It is the Google event id for hub events pushed to Google (FH-82).

### 4.1 UI tokens and tiers

Source of truth: `design/tokens.css` (copied to `packages/ui/src/tokens/tokens.css` by FH-15). Components use tokens only: no raw colour, size or spacing.

| Tier | Rule | Where |
|---|---|---|
| phone | width below 700 px | Playwright `phone` 390x844 |
| tablet | width 700 to 1239 px. With `pointer: coarse` the touch values apply | Playwright `tablet-landscape` 1180x820 |
| desktop | width 1240 px and up | Playwright `desktop` 1280x800 |
| wall | `:root[data-display="wall"]` on a coarse pointer, width 700 px and up. Set only on a paired screen device | tablet on the wall (FH-53) |

| Token | phone | desktop (fine pointer) | tablet (coarse) | wall |
|---|---|---|---|---|
| `--fs-meta` | 0.875rem | 0.875rem | 1.5rem | 1.75rem |
| `--fs-body` | 1rem | 1rem | 1.5rem | 1.875rem |
| `--fs-title` | 1.1875rem | 1.25rem | 1.875rem | 2.25rem |
| `--fs-head` | 1.625rem | 1.75rem | 2.375rem | 3.25rem |
| `--fs-display` | 2.25rem | 2.75rem | 3.5rem | 4.5rem |
| `--target` | 44px | 44px | 56px | 72px |

- Fine-pointer values between 700 and 1239 px: meta 0.875, body 1, title 1.25, head 1.625, display 2.375 (rem). Only these five `--fs-*` sizes exist; add no sixth.
- Spacing `--space-1` to `--space-6` (4, 8, 12, 16, 24, 32 px). Radius `--radius-s` 8 and `--radius-m` 16. Edge padding `--edge`. Layout widths `--nav-w` 248, `--rail-w` 128 (168 wall), `--tabbar-h` 64 (80 coarse).
- Member colours are not tokens. Each member's `Profile.colour` is a free colour (section 4.2), shown by `MemberBadge` as an initial on that colour. Members have no shapes.
- Themes: light, dark (`data-theme="dark"` or the system setting). Motion tokens `--dur-1` to `--dur-3` drop to 0.01 ms under `prefers-reduced-motion`.
- Where `design/DESIGN-LANGUAGE.md` and `design/tokens.css` differ (its colour hex values, a `rose` member colour, the tablet font table), `tokens.css` wins.

### 4.2 Member colour

Each member has a free colour and an initial. There are no member shapes. Colour is never the only cue: the initial and the name are always shown.

| Rule | Value |
|---|---|
| Stored form | `#rrggbb`, lower-case. Schema `MemberColourSchema` in `packages/core/src/api/household.ts`, functions in `packages/core/src/domain/member-colour.ts` |
| Surfaces | `--surface` and `--bg` in light (`#fffcf7`, `#f5f0e6`) and dark (`#211d19`, `#171411`) |
| Minimum contrast | 3:1 against all four surfaces (WCAG 2.2 SC 1.4.11, non-text contrast) |
| Adjusting | `adjustMemberColour(hex)`: keep HSL hue and saturation, move lightness in steps of 0.001, nearest first, until all four checks pass. A passing colour is returned unchanged |
| Initial text | `memberTextColour(hex)`: `#000000` or `#ffffff`, whichever has the higher contrast with the colour |
| Distance | `colourDistance(a, b)`: CIE Lab (CIE76) distance |
| Default | `suggestMemberColour(existing)`: of 24 hues (every 15 degrees from 215, saturation 0.65, lightness 0.40, each adjusted), the one with the largest smallest distance to the existing colours. With no members: hue 215, `#2967bd` |

- A colour that is not lower-case `#rrggbb` answers 400 `VALIDATION_FAILED`, issue `invalid_format`. A colour under 3:1 on a surface answers issue `low_contrast`. Path is `colour` or `profile.colour`. The web form sends only adjusted values.
- `core` holds these functions, so the API and the web app agree. Fixed test vectors: `#f2d94e` adjusts to `#a18a0c`; `#3a6fae` is unchanged.
- The picker shows `Adjusted from #f2d94e for contrast.` under the Hex field when it adjusted the colour (`docs/design/layout.md`).
- The eight preset colours of #21 are no longer special. A stored colour that fails 3:1 is valid data and is shown as stored.

## 5. Roles and permissions

Roles: `admin` and `member`. There are no others. A member is either a login (`userId` set) or a profile with no sign-in (`userId = null`). Both hold the `member` role unless an admin promotes a login to `admin`. No age is stored and no permission depends on one.

- The household creator is the first `admin`. Any admin grants or revokes `admin` for another member. Only a member with a login can be an admin.
- At least one admin always remains. Removing or demoting the last admin answers 409 `LAST_ADMIN`.
- A role value the server does not know yields no permissions and answers 403 `FORBIDDEN` (fail closed). The log line holds the member id and no role value. Until `tools/migrate-roles.mjs` has run, the server also reads the two retired stored values of the earlier release as `admin` and `member`. `docs/operations/migrate-roles.md` holds the values and the steps.
- `setMemberRole` and `removeMember` in `packages/db` answer `LAST_ADMIN` when the change would leave no active admin, and check it in the same transaction as the write, so two concurrent demotions leave one admin. `setMemberRole` to `admin` for a profile with no sign-in answers 400 `VALIDATION_FAILED` with `issue: 'login_required'`. An accepted invite creates a `member`.

Principals: a **member** (Cognito JWT, `Authorization: Bearer <jwt>`) or a **device** (`Authorization: Device fhd_<token>`, the paired tablet). The household id always comes from the principal, never from the request. MVP: one household per user.

Permission names (`Permission` union in `core`):

| Permission | admin | member | screen device |
|---|---|---|---|
| `household:read` | yes | yes | yes |
| `household:update` | yes | no | no |
| `household:delete` | yes | no | no |
| `member:invite` | yes | no | no |
| `member:manage` (remove, change role, make a sign-in, reset password or PIN) | yes | no | no |
| `profile:edit:own` | yes | yes | no |
| `profile:edit:any` | yes | no | no |
| `event:read` | yes | yes | yes |
| `event:create` | yes | yes | no |
| `event:edit` | yes | yes | no |
| `event:delete` | yes | yes | no |
| `list:read` | yes | yes | yes |
| `list:edit` | yes | yes | yes |
| `list:create` | yes | yes | no |
| `list:delete` | yes | yes | no |
| `connection:manage` (own connections) | yes | yes | no |
| `device:pair` | yes | no | no |
| `device:revoke` | yes | no | no |
| `reminder:manage:own` | yes | yes | no |
| `layout:edit` | yes | yes | no |
| `export:run` | yes | no | no |

- A screen device may call `DELETE /api/devices/{ownDeviceId}` with `X-Admin-Confirmation` (unpair from the tablet). It holds no `device:revoke`; the route checks own id plus the confirmation.
- `permissionsForRole` has the admin and member columns. The screen-device column is added by FH-100.
- `event:edit:own`, `event:delete:own` and `event:edit:any`, `event:delete:any` are replaced by `event:edit` and `event:delete`. An event keeps `memberId` as the person it belongs to. It is not an access rule.
- The screen device holds no member identity. Actions that need an admin on the tablet (settings, sign-out, unpair) require header `X-Admin-Confirmation: <confirmationToken>` from `POST /api/devices/confirm-admin`. The admin proves themself with their PIN when they set one, otherwise with their account password. The token is valid 5 minutes.
- Protection of a member's own view is one model for every member. `Profile.protection` is `none`, `pin` or `password`, and the member sets it. On a shared device, opening a member's Mine view asks for the PIN or password only when that member set one. A PIN is 4 to 6 digits. A password protection needs a login. An admin resets or removes any member's PIN or password. No rule depends on the role.
- The server re-checks permissions on every document update (it applies the update and runs the rule check from `core`).

## 6. Shared domain types (`packages/core/src/domain/`)

One file per type. IDs are branded strings (`HouseholdId`, `MemberId`, `EventId`, `ListId`, `ListItemId`, `ConnectionId`, `DeviceId`, `InviteId`, `ReminderId`). `Role` and `ROLES` are in `packages/core/src/domain/role.ts` (FH-30).

```ts
type Role = 'admin' | 'member'

interface Invite {
  id: InviteId
  kind: 'member' | 'found'
  householdId: HouseholdId | null
  status: 'open' | 'claimed' | 'used' | 'revoked'
  expiresAt: IsoInstant
  createdBy: MemberId | null
  createdAt: IsoInstant
  claimedUsername: string | null
  claimedAt: IsoInstant | null
  claimantSub: string | null
  usedBy: MemberId | null
}

interface Household {
  id: HouseholdId
  name: string
  homeTz: TimeZoneId
  weekStartsOn: 0 | 1
  createdAt: IsoInstant
  deleteRequestedAt: IsoInstant | null
  purgeAt: IsoInstant | null
}

interface Member {
  id: MemberId
  householdId: HouseholdId
  userId: string | null
  role: Role
  createdAt: IsoInstant
  removedAt: IsoInstant | null
}

interface Profile {
  memberId: MemberId
  displayName: string
  colour: MemberColour
  avatarKey: string | null
  hasPin: boolean
}

type EventSource =
  | { kind: 'native' }
  | { kind: 'google'; connectionId: ConnectionId; remoteCalendarId: string }

type ReminderOffsetMinutes = 0 | 15 | 60 | 1440

interface ReminderRule {
  id: string
  offsetMinutes: ReminderOffsetMinutes
  memberIds: MemberId[]
}

interface EventOverride {
  title?: string
  startUtc?: IsoInstant
  endUtc?: IsoInstant
  startDate?: LocalDate
  endDate?: LocalDate
  location?: string
  notes?: string
}

interface Recurrence {
  rrule: string
  exdates: string[]
  overrides: Record<string, EventOverride>
}

interface CalendarEventBase {
  id: EventId
  title: string
  memberId: MemberId | null
  location: string
  notes: string
  recurrence: Recurrence | null
  reminders: ReminderRule[]
  source: EventSource
  createdBy: MemberId
  createdAt: IsoInstant
  lastChangedBy: MemberId | null
  lastChangedAt: IsoInstant
  deleted: boolean
  deletedAt: IsoInstant | null
}

interface TimedEvent extends CalendarEventBase {
  allDay: false
  startUtc: IsoInstant
  endUtc: IsoInstant
  tz: TimeZoneId
}

interface AllDayEvent extends CalendarEventBase {
  allDay: true
  startDate: LocalDate
  endDate: LocalDate
}

type CalendarEvent = TimedEvent | AllDayEvent

interface EventOccurrence {
  eventId: EventId
  occurrenceKey: string
  allDay: boolean
  startUtc: IsoInstant | null
  endUtc: IsoInstant | null
  startDate: LocalDate
  endDate: LocalDate
}

type ListKind = 'todo' | 'grocery' | 'free'

interface List {
  id: ListId
  householdId: HouseholdId
  title: string
  kind: ListKind
  archived: boolean
  openItemCount: number
  createdBy: MemberId
  createdAt: IsoInstant
}

interface ListItem {
  id: ListItemId
  title: string
  done: boolean
  doneBy: MemberId | null
  doneAt: IsoInstant | null
  order: string
  notes: string
  createdBy: MemberId
  createdAt: IsoInstant
  lastChangedBy: MemberId | null
  lastChangedAt: IsoInstant
  deleted: boolean
  deletedAt: IsoInstant | null
}

type ReminderState = 'scheduled' | 'claimed' | 'sent' | 'failed' | 'cancelled' | 'acknowledged'
type ReminderChannel = 'in_app' | 'push'

interface Reminder {
  id: ReminderId
  householdId: HouseholdId
  eventId: EventId
  occurrenceKey: string
  occurrenceStartUtc: IsoInstant
  memberId: MemberId
  dueAt: IsoInstant
  channels: ReminderChannel[]
  state: ReminderState
  attempts: number
  sentAt: IsoInstant | null
  acknowledgedAt: IsoInstant | null
}

type ConnectionProvider = 'google' | 'apple_caldav' | 'ics'
type ConnectionStatus = 'active' | 'needs_reauth' | 'error' | 'disconnected'

interface ConnectedCalendar {
  remoteCalendarId: string
  name: string
  showOnWall: boolean
  readOnly: boolean
}

interface CalendarConnection {
  id: ConnectionId
  householdId: HouseholdId
  memberId: MemberId
  provider: ConnectionProvider
  accountEmail: string
  status: ConnectionStatus
  calendars: ConnectedCalendar[]
  lastSyncedAt: IsoInstant | null
  lastErrorCode: ErrorCode | null
  createdAt: IsoInstant
}

type DeviceKind = 'screen' | 'browser'

interface Device {
  id: DeviceId
  householdId: HouseholdId
  kind: DeviceKind
  name: string
  memberId: MemberId | null
  clientId: string
  hasPushSubscription: boolean
  createdAt: IsoInstant
  lastSeenAt: IsoInstant | null
  revokedAt: IsoInstant | null
}

interface NotificationSettings {
  memberId: MemberId
  eventReminders: boolean
  pushEnabled: boolean
  quietHoursStart: LocalTime | null
  quietHoursEnd: LocalTime | null
}

interface Session {
  userId: string
  householdId: HouseholdId | null
  memberId: MemberId | null
  role: Role | null
  permissions: Permission[]
}

type RemoteCalendarListResponse = {
  calendars: { remoteCalendarId: string; name: string; readOnly: boolean; isPrimary: boolean; showOnWall: boolean }[]
}

type SyncStatusResponse = {
  connections: {
    connectionId: ConnectionId
    memberId: MemberId
    status: ConnectionStatus
    lastSyncedAt: IsoInstant | null
    lastErrorCode: ErrorCode | null
  }[]
}

interface RemoteCalendar {
  remoteCalendarId: string
  name: string
  readOnly: boolean
  isPrimary: boolean
  tz: TimeZoneId
}

interface ConnectionRef {
  householdId: HouseholdId
  connectionId: ConnectionId
}

interface Connector {
  readonly provider: ConnectionProvider
  listCalendars(connection: ConnectionRef): Promise<RemoteCalendar[]>
  pull(request: PullRequest): Promise<PullResult>
}

type PullRequest = { connection: ConnectionRef; remoteCalendarId: string; syncToken: string | null }
type PullResult = { events: RemoteEvent[]; nextSyncToken: string }

interface RuntimeConfig {
  stage: 'dev' | 'prod'
  apiBaseUrl: string
  realtimeHttpHost: string
  realtimeRealtimeHost: string
  region: string
  cognitoDomain: string
  cognitoUserPoolId: string
  cognitoClientId: string
  vapidPublicKey: string
  signInProviders: SignInProvider[]
}

type SignInProvider = 'google' | 'apple' | 'microsoft'
```

- `Connector`, `RemoteCalendar` and `ConnectionRef` live in `packages/connectors/src/connector.ts` (FH-75); `pull`, `PullRequest`, `PullResult` and `RemoteEvent` are added by FH-78 (FH-82 adds the push methods). `RemoteCalendarListResponse` is `core` (FH-76): `showOnWall` comes from the stored `ConnectedCalendar`. `SyncStatusResponse` never holds an email or a calendar name (FH-81).
- `readOnly` from Google `accessRole`: `owner`, `writer`, `writerWithoutPrivateAccess` give `false`; `reader` gives `true`.
- Sync state `status` values: `pending`, `active`, `removing`. `ConnectionStatus` includes `disconnected` (FH-160).
- `Device.hasPushSubscription` is true when the device item holds `push`.
- `NotificationSettings`: exactly one of `quietHoursStart` and `quietHoursEnd` null is invalid on write and treated as never quiet on read.
- `SignInProvider` and `SIGN_IN_PROVIDERS` (the closed list of values) live in `packages/core/src/config/sign-in-providers.ts`. `RuntimeConfig.signInProviders` holds the federated providers enabled for the stage, in display order. `StageConfig.signInProviders` in `infra/config/stages.ts` is the source; the Web stack copies it into `config.json`. The list has no duplicates and holds only values of the union; anything else fails config validation at start. A provider is on when it is in the list and off when it is not. The list is `[]` in every stage until #163 adds `'google'`.
- U1 shows the username and password form first. With an empty list it shows nothing else. With one or more providers it shows a separator with the word "or", then one full-width button per provider in list order, stacked. The button reads "Continue with <Provider>" and carries that provider's own mark, drawn to the provider's branding rules. A provider entry in the list also needs its Cognito identity provider and app-client setting; the list alone does not create one.
- `RuntimeConfig.cognitoUserPoolId` is the user pool id (`<region>_<id>`). The web app needs it for the SRP password proof and derives the Cognito region from its prefix. It comes from the Auth stack output `UserPoolId`.
- `RuntimeConfig.realtimeHttpHost` and `realtimeRealtimeHost` are host names without `https://`. They come from the Realtime stack (`httpDns` and `realtimeDns`), and the Web stack writes them into `config.json` (section 3).
- Hub-only fields (never sent to a provider): `memberId`, `reminders`, and everything in `ConnectedCalendar.showOnWall`.
- Server-only data (not in these types): sync state, link base records, token hashes, push subscriptions, PIN hashes (`pinHash`, `pinFailures`, `pinLockedUntil`).

## 7. DynamoDB single table

Table `family-hub-dev-main`. Attributes: `pk`, `sk` (strings), `entity` (item type name), `hhId`, `createdAt`, `updatedAt`, `ttl` (epoch seconds, TTL attribute), `gsi1pk`, `gsi1sk`, `gsi2pk`, `gsi2sk`. Key builders live only in `packages/db/src/keys/`; nobody writes a key string by hand elsewhere. Builder names: `documentKey`, `updateKey`, `listKey`, `rateLimitKey` (FH-42), `auditKey` (FH-154), `deviceTokenIndexKey` (FH-55), `inviteKey`, `inviteTokenIndexKey`, `foundInviteKey`, `foundInviteClaimantIndexKey`, `liveInviteKey`, `cleanupInviteIndexKey`, `joinRateLimitKey`, `householdIndexKey` (FH-148).

Rules: every household item has `pk = HH#<hhId>`. Every query takes `householdId` as a required argument. Padded numbers: `seq` is 12 digits, zero-padded. Time in keys: `yyyyMMddHHmm` in UTC.

| Entity | `pk` | `sk` | GSI keys and notes |
|---|---|---|---|
| household | `HH#<hhId>` | `META` | Fields as `Household`. No index key |
| household index marker | `HH#<hhId>` | `INDEX` | Built by `householdIndexKey(hhId)`: `gsi2pk = HOUSEHOLDS`, `gsi2sk = HH#<hhId>`. Attributes `entity` = `household-index` and `hhId`; no name, time zone or other household field. Written by `createHouseholdWithFirstMember` in the same `TransactWriteItems` as the household (a code change to FH-30, owned by #43) and deleted with the household partition by `purge`. It is the only item in `gsi2pk = HOUSEHOLDS`. `listHouseholdIds` queries that partition and projects `gsi2sk` only. A household created before FH-148 has no marker and no backfill runs (development data only): its claims are not cleaned up |
| login lock | `USER#<userId>` | `HOUSEHOLD` | Attribute `hhId`. Written in the same transaction as the household (`createHouseholdWithFirstMember`, FH-30) and by invite accept (FH-39). A failed condition answers 409 `HOUSEHOLD_EXISTS`. The `purge` Lambda deletes it with the household |
| member | `HH#<hhId>` | `MEMBER#<memberId>` | GSI1: `gsi1pk = USER#<userId>`, `gsi1sk = HH#<hhId>` (login to household lookup). Absent for profile-only members |
| profile | `HH#<hhId>` | `PROFILE#<memberId>` | Server-only `pinHash`, `pinFailures`, `pinLockedUntil` |
| notification settings | `HH#<hhId>` | `NOTIF#<memberId>` | |
| invite, kind `member` | `HH#<hhId>` | `INVITE#<inviteId>` | GSI1: `gsi1pk = INVITE#<sha256(token)>`, `gsi1sk = HH#<hhId>`. `ttl` = expiry + 7 days. Fields: `status` (stored: `open`, `claimed`, `used`, `revoked`), `kind` (`member`, `found`), `expiresAt`, `createdBy`, `claimedUsername` (lowercased when the pool is case-insensitive, as given when it is case-sensitive), `claimantSub` (the Cognito `sub` of the login created by `join`, written after `AdminCreateUser` succeeds), `claimPending` (true from the claim until `claimantSub` is written), `claimedAt`, `usedBy`. From the claim on, `gsi2pk = CLEANUP#<hhId>` and `gsi2sk = <claimedAt>#<inviteId>` (`cleanupInviteIndexKey(scope, claimedAt, id)` with `scope` = the household id; sparse index, one partition per household). A revoke keeps both keys. They are removed on `accept`, on a release, and by the revoke route or the cleanup of #197 after the login is deleted or found gone. `inviteKey(hhId, inviteId)` builds the key and `inviteTokenIndexKey(tokenHash, hhId)` the GSI1 keys. `expired` is derived, never stored |
| invite, kind `found` | `INVITE#<sha256(token)>` | `INVITE#found` | Built by `foundInviteKey(tokenHash)`. Attributes: `entity` = `invite`, `kind` = `found`, `id` (`inv_` plus a ULID, set by `pnpm admin:invite`; the id that is logged and written into the login), `status`, `expiresAt`, `createdAt`, `claimedUsername`, `claimantSub`, `claimPending`, `claimedAt`, `usedBy`, `ttl` = expiry + 7 days. No `householdId`, no `hhId`, and `createdBy` is null. While `claimed`: GSI1 `gsi1pk = USER#<claimedUsername>`, `gsi1sk = INVITE#found` (`foundInviteClaimantIndexKey(username)`, the claimant lookup of `POST /api/household`; a username is 3 to 32 characters and a user id is 36, so the two never collide; the username is stored lowercased when the pool is case-insensitive, as given when it is case-sensitive) and GSI2 `gsi2pk = CLEANUP#found`, `gsi2sk = <claimedAt>#<sha256(token)>` (`cleanupInviteIndexKey('found', claimedAt, tokenHash)`; one fixed partition that holds no household data). `claimPending` as for kind `member`. A release and the move to `used` remove `gsi1pk`, `gsi1sk`, `gsi2pk` and `gsi2sk` |
| live invite | `HH#<hhId>` | `INVITE#LIVE` | Built by `liveInviteKey(hhId)`. Attributes `inviteId` (absent when the household has no live invite) and `ttl` = the named invite's `expiresAt` + 1 hour. DynamoDB may delete an expired item up to 48 hours late, so a reader treats an item whose `ttl` is in the past as absent. Written by create, revoke and accept in the same `TransactWriteItems` as the invite, with a condition on the `inviteId` the writer read. Stale rules: see invite and member rules |
| device | `HH#<hhId>` | `DEVICE#<deviceId>` | GSI1: `gsi1pk = DEVTOKEN#<sha256(token)>`, `gsi1sk = HH#<hhId>`. Holds `push` (endpoint, keys) for browsers |
| pairing | `PAIR#<pairingId>` | `META` | Created by the tablet before it has a household. `ttl` = 10 minutes. Fields: `codeHash`, `pollSecretHash`, `status`, `hhId` and `deviceId` once approved. GSI1: `gsi1pk = PAIRCODE#<codeHash>`, `gsi1sk = PAIR#<pairingId>` |
| admin confirmation | `HH#<hhId>` | `CONFIRM#<sha256(token)>` | `ttl` = 5 minutes |
| list | `HH#<hhId>` | `LIST#<listId>` | Metadata only (`title`, `kind`, `archived`, `openItemCount`). `POST /api/lists` writes only this item; `DOC#lst_<id>` is created by the append Lambda on the first update (section 10) |
| list item | not stored | | Lives only in the list document (section 9). `openItemCount` = count of items with `done: false` and `deleted: false`, a projection written from the `UPD#` stream (the `lst_` projector, #185) |
| rate limit | `HH#<hhId>` | `RATE#<principalId>#<yyyyMMddHHmm>` | `count`, `ttl` = 120 seconds |
| join rate limit | kind `member`: `HH#<hhId>`; kind `found`: `INVITE#<sha256(token)>` | `member`: `RATE#JOIN#<sha256(token)>#<yyyyMMddHH>`; `found`: `RATE#JOIN#<yyyyMMddHH>` | Built by `joinRateLimitKey(householdId \| null, tokenHash, yyyyMMddHH)` (with a new key-part validator for `yyyyMMddHH`). `count`, `ttl` = 2 hours. One counter per invite token per hour, separate from `rateLimitKey` (per principal, per minute, `ttl` 120 seconds). Written only after the token lookup hit, so an unknown token writes nothing |
| event projection | `HH#<hhId>` | `EVT#<eventId>` | Written from the `UPD#` stream (#185), through the `cal` projector owned by FH-70: `title`, `memberId`, `allDay`, `startUtc`, `endUtc`, `startDate`, `endDate`, `tz`, `deleted`, `reminders`, `source`. Used by reminders and sync. Never edited directly |
| recurrence | `HH#<hhId>` | `RECUR#<eventId>` | Projection of the series: `rrule`, `exdates`, `overrides`, `tz`, `dtstart`. Same writer. GSI2: `gsi2pk = REMTOPUP#<yyyyMMdd>`, `gsi2sk = HH#<hhId>#<eventId>`, set only for a series with no end inside the reminder horizon; the date is the last covered day minus `REMINDER_TOPUP_LEAD_DAYS`. Written by `syncReminders` (FH-70), read by FH-92 |
| reminder | `HH#<hhId>` | `REM#<reminderId>` | GSI2: `gsi2pk = REMDUE#<yyyyMMddHHmm of dueAt>`, `gsi2sk = HH#<hhId>#<reminderId>` (removed once `sent` or `cancelled`). GSI1: `gsi1pk = REMOF#<eventId>`, `gsi1sk = <occurrenceKey>#<memberId>#<offsetMinutes>` (find a series' reminders to rebuild). `ttl` = 7 days after `dueAt` |
| calendar connection | `HH#<hhId>` | `CONN#<connectionId>` | Refresh token is in SSM, not here |
| sync state | `HH#<hhId>` | `SYNC#<connectionId>#<encodeURIComponent(remoteCalendarId)>` | `syncToken`, `channelId`, `channelToken`, `channelExpiresAt`, `lastSyncedAt`, `status` (`pending`, `active`, `removing`), `consecutiveFailures`, `leaseOwner`, `leaseExpiresAt`. GSI2: `gsi2pk = SYNCDUE#<yyyyMMddHHmm of nextActionAt, 5-minute floor>`, `gsi2sk = HH#<hhId>#<connectionId>`. GSI1: `gsi1pk = CHAN#<channelId>`, `gsi1sk = HH#<hhId>` (webhook lookup) |
| link base | `HH#<hhId>` | `LINK#<connectionId>#<remoteEventId>` | Remote id, etag, `eventId`, field values last pushed or pulled (the base), `baseAt` (the time the base was last written). Outside the CRDT. The Google event holds the hub id in `extendedProperties.private.fhEventId` |
| document meta | `HH#<hhId>` | `DOC#<docId>` | `seq` (counter, moved by a conditional update), `snapshotSeq`, `schemaVersion`, `updatedAt` |
| document update | `HH#<hhId>` | `UPD#<docId>#<seq>` | `update` (Binary), `by` (memberId or deviceId), `clientId`, `at`. `ttl` set after compaction (3 days). Stream source for audit |
| document snapshot chunk | `HH#<hhId>` | `SNAP#<docId>#<snapshotSeq 12 digits>#<chunk 3 digits>` | `data` (Binary, gzip of the Yjs state, at most 300,000 B per chunk). One snapshot is one or more chunks |
| document ID index | `HH#<hhId>` | `YR#<docId>#<client 12 digits>#<clock 12 digits>` | One range per live field value: `length`, `fields` (field names), `eventId`, `owner`. Contiguous clocks of one event share one range. `ttl` set when a rebuild replaces it |
| entity marker | `HH#<hhId>` | `ENT#<docId>#<entityId>` | `entityId`, `docId`. Written only with `existence: 'marker'` (#256): one per created event or item id, in the append transaction, condition `attribute_not_exists(pk)`. No `ttl`. Not used by the production path |
| audit | `HH#<hhId>` | `AUDIT#<at>#<docId>#<seq>#<n>` (`seq` and `n` padded to 12 digits) | `by` (memberId or deviceId), `clientId`, `docId`, `seq`, `at`, `field`, `entityId`, `oldValue`, `newValue` (JSON values, each cut to 200 characters). `ttl` = `at` + 2,592,000 seconds |

GSIs (both projection ALL, both sparse):
- `gsi1` (`gsi1pk`, `gsi1sk`): lookups by identity, token hash, channel id, series, and the claimant of a claimed `found` invite (`USER#<username>`).
- `gsi2` (`gsi2pk`, `gsi2sk`): work due this minute (reminders), this 5-minute window (sync), or series that need reminder top-up (`REMTOPUP#`), claimed and revoked-but-not-cleaned invites (`CLEANUP#<hhId>` and `CLEANUP#found`, cleanup of #197), and the household list (`HOUSEHOLDS`, marker items only).

Cross-household queries: `listDueReminders` (FH-91) and `listTopUpSeries` (FH-92) are the only ones besides the sync dispatcher; both are allow-listed in the isolation suite (FH-33). FH-148 adds the functions below to `CROSS_HOUSEHOLD_QUERIES` in `apps/api/src/isolation/cross-household-queries.ts` (FH-33 carries this list). Each takes a `DbContext` and no `householdId`, so the isolation scan flags it without an entry. Every other invite function takes a `householdId` argument (`null` for kind `found`) and needs no entry.

| Function | Reads | Reason |
| --- | --- | --- |
| `findInviteByToken` | primary key `INVITE#<sha256(token)>` / `INVITE#found`, then GSI1 `gsi1pk = INVITE#<sha256(token)>` | runs before a household is known (`GET`, `join` and `accept` start from a token) |
| `findFoundInviteByUsername` | GSI1 `gsi1pk = USER#<username>`, `gsi1sk = INVITE#found` | runs before a household exists (`POST /api/household`) |
| `listHouseholdIds` | GSI2 `gsi2pk = HOUSEHOLDS`, `gsi2sk` only | the cleanup job needs every household id; the marker item holds no household data |
| `listCleanupFoundInvites` | GSI2 `gsi2pk = CLEANUP#found` | kind `found` has no household |
| `userHasHousehold` | primary key `USER#<sub>` / `HOUSEHOLD`, consistent read | the cleanup job checks a login lock by `sub` before it deletes a login (#197) |
| `deleteUnfinishedInviteUsers` | the cleanup job entry point (#197) | the job itself works across households: it calls `listHouseholdIds`, then queries `CLEANUP#<hhId>` per household with that id |

Cognito for invites (FH-148). The pool schema (#36) gets one custom string attribute `inviteId` (`custom:inviteId`, 1 to 2048 characters) created with `mutable: false`, so only `AdminCreateUser` sets it and nothing changes it afterwards. The web app client (#36) has explicit lists and `custom:inviteId` is in neither: `readAttributes` = `email`, `email_verified`, `name`; `writeAttributes` = `email`, `name` (the Google attribute mappings, #163, may only map attributes in `writeAttributes`, and `custom:inviteId` is mapped from no identity provider). #36 checks both lists against the attributes the web app reads and writes and adds any it uses. Custom attributes are permanent once added (no removal, no change of mutability or length), so #36 gets the schema right the first time. An infra test (auth stack) asserts the attribute is immutable and is in neither list. The value is `inviteRef`, built in `packages/core`: `<hhId>/<inviteId>` for kind `member`, `found/<sha256(token)>` for kind `found`, so a reader finds the invite item without a search. The API Lambda role (ADR 0021 records the grant, with the table, the indexes and the documents bucket) and the cleanup role get these Cognito actions, each with Resource the user pool ARN and no other resource:

| Caller | Actions |
| --- | --- |
| `join` | `cognito-idp:AdminCreateUser`, `cognito-idp:AdminSetUserPassword` (`Permanent=true`), `cognito-idp:AdminDeleteUser` (its own user after a lost claim) |
| revoke (`DELETE` and the create that replaces a `claimed` invite) | `cognito-idp:AdminGetUser`, `cognito-idp:AdminDeleteUser` |
| `accept` (step 7) | `cognito-idp:AdminGetUser`, `cognito-idp:AdminDeleteUser` (orphan login) |
| cleanup job (`deleteUnfinishedInviteUsers`) | `cognito-idp:AdminGetUser`, `cognito-idp:AdminDeleteUser` |

`ListUsers` is not used: every lookup is `AdminGetUser` on `claimedUsername` (`join`, revoke, cleanup) or on the `username` claim of the access token (`accept`). `AdminDeleteUser` treats `UserNotFoundException` as success. The API Lambda timeout is under 5 minutes; the 5-minute pending-claim cleanup relies on it.

The cleanup job has one known window of a few milliseconds. It reads the login, re-reads the invite, then calls `AdminDeleteUser`. If a concurrent revoke deletes that login and a new claim creates one under the same username inside the window, the job deletes the new login, because it checked `custom:inviteId` and `claimantSub` on the earlier read. Cognito has no conditional delete, and the job only touches claims older than 5 minutes, so the window is accepted.

Consistency rules:
- Document write = one transaction: update `DOC#` to `seq = prev + 1` with condition `seq = prev` (or `attribute_not_exists(pk)` when the document has no `DOC#` yet), put `UPD#`, put the new `YR#` ranges. A cancelled transaction (lost race) is retried, unless the caller passed `expectedSeq` (a create check, section 9): then a moved `seq` fails with `CONFLICT` and the caller checks again. The write never loads the document; the create check before it may (section 9).
- Reminder claim: conditional update `state = scheduled` to `claimed`. Sent only by the winner.
- Sync lease: conditional update on `leaseExpiresAt < now`.
- Household delete (R2): after `purgeAt`, the `purge` Lambda deletes every item with `pk = HH#<hhId>`, the S3 prefix `<hhId>/`, and the SSM prefix for its connections.

Local tests: DynamoDB Local with the same table definition, taken from one exported function `tableDefinition` in `packages/db`, and checked against the CDK Data stack by a drift test in `infra/test/`.

## 8. Realtime (AppSync Events)

Namespace `household`. Channel: `/household/<channelHhId>/<stream>`, where `<channelHhId>` is the household id with `_` replaced by `-` (`hh-<ULID>`). AppSync Events refuses `_` in a channel segment (`Invalid Channel Format`). `core` exports `toChannelSegment` and `fromChannelSegment` for the mapping; the authorizer calls `toChannelSegment` on the principal's household id and compares the result with the requested channel as an exact string, so it never parses the channel it receives. Streams: `docs`, `presence`, `entities`, `notices`. A client subscribes to `/household/<channelHhId>/*` for its own household only. The Lambda authorizer (in `apps/api/src/functions/realtime-authorizer.ts`) accepts member JWTs and device tokens, and rejects any path whose household is not the principal's. Clients may publish only to `presence`. The server publishes the rest.

Envelope (`RealtimeMessageSchema` in `packages/core/src/realtime/realtime-message.ts`; the payload is checked per type by the consumer):

```ts
interface RealtimeMessage<TType extends string, TPayload> {
  v: 1
  id: string
  type: TType
  at: IsoInstant
  hhId: HouseholdId
  payload: TPayload
}
```

| Stream | `type` | Payload | Sent by |
|---|---|---|---|
| `docs` | `doc.update` | `{ docId, seq, update: string \| null, byMemberId: MemberId \| null, clientId }` (`update` is null when the JSON message is over 200 KB; the client fetches `seq`) | `api` after append |
| `docs` | `doc.compacted` | `{ docId, snapshotSeq }` | `worker` |
| `presence` | `presence.update` | `{ docId, memberId, clientId, focusId: string \| null, isEditing: boolean }` (never stored; at most 1 per second per client; lives 10 seconds) | client |
| `entities` | `entity.changed` | `{ entity: 'household' \| 'member' \| 'profile' \| 'list' \| 'device' \| 'connection', id: string, change: 'created' \| 'updated' \| 'deleted' }` (for `list`, `updated` is also sent by the projector, once, when `openItemCount` changes) | `api` |
| `notices` | `reminder.due` | `{ reminderId, eventId, title, occurrenceStartUtc, memberIds }` | `reminder-dispatcher` |
| `notices` | `sync.status` | `{ connectionId, status: ConnectionStatus, lastSyncedAt: IsoInstant \| null, errorCode: ErrorCode \| null }` | `worker` |
| `notices` | `device.revoked` | `{ deviceId }` | `api` |

Publish: the service limit is 240 KB per event string. A refused publish returns HTTP 200 with the reason in `failed` (`EventTooLargeException`), so every publisher reads `failed` and treats a non-empty list as an error.

Revocation: removing a device token refuses new connections after about 56 seconds (authorizer cache 60 seconds). A socket opened before that keeps receiving. `device.revoked` therefore needs an explicit client close; the design is issue #186.

Web client (`apps/web/src/sync/realtime-client.ts`, FH-55): reconnect delays are `RECONNECT_DELAYS_SECONDS` = 1, 2, 4, 8, 16, 30 seconds (then 30) plus up to 25% jitter, reset once subscribed. Messages that fail the schema or carry another `hhId` are dropped. `stop` cancels a pending reconnect and a pending auth call, and `start` after `stop` opens exactly one socket. `publish` accepts only `presence`. `loadWebConfig` throws `VALIDATION_FAILED` with the invalid keys in `details`. `realtimeHttpHost` and `realtimeRealtimeHost` are optional, and an empty string counts as absent; when present they must be host names. The realtime client is created only when both are present (`readRealtimeHosts`), so sign-in works without them. It throws `SERVICE_UNAVAILABLE` when `/config.json` cannot be fetched.

Client behaviour: apply `doc.update` in any order, ignore duplicates, fetch `GET /api/docs/<docId>/updates?after=<lastSeq>` on a gap or reconnect. Poll `GET /api/docs/<docId>/updates` every 120 seconds as a fallback. Tablet refreshes fully at 00:00 in `Household.homeTz`, after a random delay of 0 to 60 seconds. Stale thresholds: amber after 2 minutes, red after 15 minutes without server contact (constants in section 2.1). Poll fallback stays `POLL_INTERVAL_SECONDS = 120`.

Client hooks: `useSyncStatus()` (FH-46) exposes `status` and `lastServerContactAt`. `usePresence({ docId, focusId })` (FH-52) takes any document id and focus id, so list item ids work.

Authorizer: it verifies the Cognito access token (token use `access`) and device tokens. The authorizer result cache is 60 seconds, keyed by token, operation and channel. Auth modes: connection `AWS_LAMBDA`; subscribe `AWS_LAMBDA`; publish `AWS_LAMBDA` and `AWS_IAM`.

## 9. Shared documents (Yjs)

Library: Yjs, imported only in `packages/core/src/documents/` and the test helper `packages/core/src/testing/raw-document-edit.ts`. The public interface is `SharedDocument` with `applyLocalChange`, `applyRemoteUpdate`, `encodeState`, `readCalendarEvents`, `readListItems` (names fixed; Loro can replace the implementation). Update encoding: Yjs v1 update bytes. Parameters (FH-41; FH-41 copies the final shapes from the FH-26 spike note in the same PR):

```ts
interface SharedDocument {
  readonly docId: string
  applyLocalChange(change: DocumentChange): Uint8Array
  applyRemoteUpdate(update: Uint8Array): void
  encodeState(): Uint8Array
  readCalendarEvents(): CalendarEvent[]
  readListItems(): ListItem[]
}

type DocumentChange =
  | { kind: 'event.create'; event: CalendarEvent }
  | { kind: 'event.edit'; eventId: EventId; fields: EventFieldChanges }
  | { kind: 'event.delete'; eventId: EventId }
  | { kind: 'item.create'; item: ListItem }
  | { kind: 'item.edit'; itemId: ListItemId; fields: ItemFieldChanges }
  | { kind: 'item.delete'; itemId: ListItemId }

createSharedDocument({ docId, clock, actor, state? }): SharedDocument

authorEditUpdate(state: DocumentState, edit: EditRequest): Uint8Array
```

`actor` is `{ memberId: MemberId | null; clientId: string }`; `state` is an optional `Uint8Array` from `encodeState`. `authorEditUpdate` is for the server: `DocumentState` is `{ docId; snapshot: Uint8Array | null; tail: Uint8Array[] }`, `EditRequest` is `{ change: DocumentChange; actor; clock }`. It applies the snapshot and the tail, applies the change and returns only the update the change produced, or an empty update when an edit or delete names an entity that is not live. It checks no permission: the caller passes the result through `checkDocumentChange` with the member's principal, and appends it only when that passes. It stamps `actor.memberId` on the change. Yjs changes the client id when the state already holds updates from the same `actor.clientId` and prints a warning, so the id on the update is not stable per grant; the update is still valid, and the caller may pass a fresh `clientId` per call to avoid the warning. Decision: `docs/adr/0031-mcp-transport-and-edit-path.md`. `EventFieldChanges` and `ItemFieldChanges` are partial maps of the writable fields only (never `id`, `createdBy`, `createdAt`, `lastChangedBy`, `lastChangedAt`, `deleted`, `deletedAt`). `recurrence` maps to the flat fields `rrule`, `exdates`, `overrides`; `recurrence: null` writes `rrule` as `''`.

Projectors: `type DocumentProjector = (input: { householdId: HouseholdId; docId: string; before: SharedDocument; after: SharedDocument; update: Uint8Array }) => TransactWriteItem[]`. The append path holds no document for the rules that need values (a create loads it only to check ids, section 9), so projectors run outside it, from the `UPD#` stream (issue #185). FH-42 registers the `lst_` projector (`LIST#.openItemCount`); FH-70 registers the `cal` projector (`EVT#`, `RECUR#`, reminders).

The `projector` Lambda (issue #185, `family-hub-dev-projector`) reads the table stream with batch size 1, an `INSERT` filter on `sk` beginning `UPD#`, 3 retry attempts, a 1-hour record age limit and the jobs dead-letter queue as failure destination. For each update it loads the snapshot and the tail up to `seq - 1` (`before`), applies the update (`after`), runs the registered projectors in one transaction, and publishes `entity.changed` for a list when `openItemCount` changed. A projector returns items without `TableName`; the runner adds it. For `cal` it then runs `checkDocumentInvariants({ after })` (`packages/core/src/documents/`). On an `end_before_start` violation it logs `warn` with ids and `code`, reloads the current document, and appends one compensating update per still-broken event as client `cli_worker` with `by: null`, then publishes `doc.update`. The repair restores the previous value of each of `startUtc`, `endUtc`, `startDate`, `endDate` that the checked update changed. When no valid previous value exists (a new event, or an all-day switch) it sets `endUtc` to one hour after `startUtc`, or `endDate` to `startDate`.

Documents (DECIDED):

| Document | `docId` | One document is | Writers |
|---|---|---|---|
| Calendar | `cal` | all events of the household (native and mirrored from providers) | members by permission; `worker` as a peer |
| List | `lst_<ULID>` (equals the list id) | all items of one list | members and screen device |

Calendar size: at most 4,000 events per household document, an estimate (compaction p95 1,009 ms at 2,000 events, scaled linearly; a 4,000-event document was not built). No archive split in the MVP. Revisit when a household nears the limit (open an issue then). Decision: `docs/adr/0017-document-append-log.md`.

Layout, calendar document (`Y.Doc` root types):
- `meta`: `Y.Map` with `schemaVersion` (number, starts `1`).
- `events`: `Y.Map` keyed by `eventId`. Each value is a `Y.Map` with the field names of `CalendarEvent` flattened: `title`, `allDay`, `startUtc`, `endUtc`, `tz`, `startDate`, `endDate`, `memberId`, `location`, `notes`, `rrule`, `sourceKind`, `connectionId`, `remoteCalendarId`, `createdBy`, `createdAt`, `lastChangedBy`, `lastChangedAt`, `deleted`, `deletedAt`, plus child maps:
  - `exdates`: `Y.Map` keyed by occurrence key, value `true`.
  - `overrides`: `Y.Map` keyed by occurrence key, value a `Y.Map` of `EventOverride` fields.
  - `reminders`: `Y.Map` keyed by `ReminderRule.id`, value `Y.Map` with `offsetMinutes` and `memberIds` (the array is one atomic value).
- `notes` is `Y.Text` only if the spike shows two people typing at once matters; otherwise a plain string. OPEN, recommendation: plain string in the MVP.

Layout, list document:
- `meta`: `Y.Map` with `schemaVersion`.
- `items`: `Y.Map` keyed by `ListItemId`; value `Y.Map` with `title`, `done`, `doneBy`, `doneAt`, `order`, `notes`, `createdBy`, `createdAt`, `lastChangedBy`, `lastChangedAt`, `deleted`, `deletedAt`.
- `order` is a fractional-index string (`fractional-indexing` package). No positional arrays anywhere.

Rules:
- Add fields only. Never rename or remove one. Bump `schemaVersion` only when a server migration writes new fields from old ones.
- Delete = set `deleted: true` and `deletedAt`. Items and events marked `deleted` are never purged in the MVP (R2).
- Every client edit also sets `lastChangedBy` and `lastChangedAt`.
- Readers (`readCalendarEvents`, `readListItems`) skip an entry that is not a `Y.Map` or whose ids fail validation (`InvalidEntityIdError`). Any other error propagates.
- The numeric Yjs client id is a 32-bit FNV-1a hash of `actor.clientId`. It stays 32-bit: the server index and the update bytes carry it, and a household has a handful of clients (collision odds about 1 in 10^7 for 20 clients). No wire change.
- The server validates each incoming update from its bytes and the ID index, without loading the document, except for one check (see the next bullet), and rejects with `DOCUMENT_UPDATE_REJECTED` if it breaks a rule that the index can check. Checks on append: update size, root name (`events` or `items` only), protected fields (`id`, `createdBy`, `createdAt`), delete set (an entry must be the origin of a value written in the same update, so a client cannot delete by ID), `deleted` written more than once for one entity in the same update (`invalid_document`), unknown origin. The `owner` of an index range is provenance for merge and does not gate an edit: the permission check is `event:create`, `event:edit` or `event:delete`. The end-before-start rule needs field values the index does not hold; it is not refused on append. The update is stored and published, and the projector (#185) writes a compensating update that restores a valid range. A client does not expect a rejection for it. After a rejection the client reloads state from the server.
- Max encoded state of a list document with 500 items and 20,000 changes: 1 MB (measured with Yjs: 622,548 B, `docs/spikes/FH-26-compare-yjs-loro-scripted-clients.md`).
- Create over an existing id (#254). `checkDocumentChange` calls `lookupExisting` only when the update creates an event or an item. The check runs in the API append path (`appendCheckedUpdate` in `packages/db`, used by `POST /api/docs/:docId/updates` and by the projector repair). `lookupExisting` loads the stored state of the caller's household document only (snapshot plus update tail, the same read as `loadDocumentState`) and answers per id, counting deleted entries too, since tombstones are never purged. A create over an existing id is refused with `DOCUMENT_UPDATE_REJECTED` and `reason: 'not_permitted'`. The append transaction then carries the sequence that was read as `expectedSeq`: the `DOC#` condition is `seq = expectedSeq`, so a create that races another append fails the condition, the check runs again against the new state, and the second create is refused. A create of a different id that raced another append is checked again and retried up to 10 times, with a pause of 10 ms per attempt plus up to 30 ms of jitter (the pause the plain append retry uses); it is stored, not refused. The route returns `CONFLICT` (409) only when the sequence still moves after the tenth attempt, or when the attempts have taken more than 5 seconds (`CHECK_BUDGET_MS`), so a burst of creates on one document ends in a retryable 409 and not in a Lambda timeout; the client then retries after a short pause. A create over an id that exists is never a `CONFLICT`: it is refused with `DOCUMENT_UPDATE_REJECTED`. The projector repair logs a `CONFLICT` at `error` and ends the record. An update that creates nothing takes the unchanged path and loads no document. A create pays for one document load; the cost grows with document size (measured locally: about 130 ms at 2,000 events, 50 ms at 500). `checkDocumentChange` also returns `createdIds`, the ids the update creates in creation order. `appendCheckedUpdate` takes `existence`: `'load'` (default, as above) or `'marker'` (#256). With `'marker'` the lookup loads nothing, the append transaction puts one `ENT#` item per created id with `attribute_not_exists(pk)` (key builder `entityMarkerKey`), and a taken marker refuses the create with `DOCUMENT_UPDATE_REJECTED` and `reason: 'not_permitted'`; a moved `seq` is retried up to 10 times. The route and the repair use `'load'`. Latency figures and the Lambda run are in `docs/operations/create-latency.md`.
- Max update size 256 KB (`DOCUMENT_TOO_LARGE`). An append is one transaction of at most 100 items: the `DOC#` update, the `UPD#` put and at most 98 new index ranges. At 5.2 ranges per new event that is about 19 new events per update; a larger update returns `DOCUMENT_TOO_LARGE`, so a bulk import splits its updates. Append rate limit `DOCUMENT_UPDATES_PER_MINUTE` per principal (item `RATE#`, section 7).
- Transient store errors (#346). `POST /api/docs/:docId/updates` retries the existence check, the rate-limit write and the append when DynamoDB answers `TransactionInProgressException`, `ThrottlingException`, `ProvisionedThroughputExceededException` or `RequestLimitExceeded`, or cancels a transaction only for throttling. A call gets 4 attempts, with full-jitter backoff (ceilings 40, 80 and 160 ms, so under 300 ms of waiting in total). When the attempts run out the route answers 503 `SERVICE_UNAVAILABLE` with `Retry-After: 1`, not `INTERNAL`, and stores nothing; the same update can be sent again. The `error` log line carries `cause` (`<ErrorName>: retries exhausted`), `operation` and `docId`. Code: `retryTransient` in `packages/db/src/client/retry-transient.ts`.
- `AppendUpdateResponse` is `{ seq: number; openItemCount: number | null }`. `openItemCount` is `null`: the append doesn't load the document to count, and the list count arrives through `entity.changed` (#185).

Storage:
- Updates: `UPD#<docId>#<seq>` items (section 7). `seq` starts at 1 per document.
- Snapshot: `SNAP#` items (section 7), gzip of the full Yjs state in chunks of at most 300,000 B, written under `snapshotSeq` = the last compacted `seq`. A 2,000-event calendar is one chunk of about 226 KB. Daily copy in S3: `<hhId>/docs/<docId>/daily/<yyyy-MM-dd>.bin`, written with the object tag `retention=daily`; the lifecycle rule expires objects with that tag after 30 days (a prefix rule cannot hold a wildcard in the middle). The daily copy and the 1-day compaction trigger are built by FH-155.
- Compaction (`worker` job `doc.compact`, on the `worker` Lambda at 1,769 MB, not on the append Lambda; compaction p95 was 3,324 ms at 512 MB and 1,009 ms at 1,769 MB): enqueued by `dispatcher` when a document has more than `COMPACTION_UPDATE_THRESHOLD` (200) updates since `snapshotSeq` or more than 1 day since the last snapshot (the 1-day trigger is FH-155). Reads `DOC#`, the snapshot chunks and the tail, applies, encodes, gzips, writes the chunks, updates `DOC#.snapshotSeq` with a condition, sets `ttl` on the compacted `UPD#` items (`UPDATE_TTL_AFTER_COMPACTION_SECONDS`, 3 days), rebuilds the `YR#` ranges from the compacted document (#184), while the `ttl` writes on the compacted `UPD#` items run beside it: it writes the live ranges that no stored range already contains, in batches of 25 with a retry for unprocessed items, then sets `ttl` (the same 3 days) on each stored range that holds no live ID and whose IDs are all inside the compacted state. A rebuild never shortens or overwrites a stored range that is still live: a stored range that contains a live range is kept as it is, so a copy forked before the compaction can still edit a value that a later update replaced. A range that expires keeps covering its IDs until its `ttl` passes. Index equality is stated by covered IDs, not by item count: after the compaction every live ID is covered, and a range that holds both live and replaced IDs keeps covering the replaced ones. One event with 199 renames has 2 live range items after the rebuild (the create range of 20 IDs and the latest rename of 3 IDs) against 1 item (20 IDs) before the renames, and the count does not grow with further renames. Nothing deletes a `YR#` item in code. The rebuild is skipped when the `snapshotSeq` condition fails. The job logs `DOC_INDEX_REBUILT` at `info` with `rangesWritten`, `rangesExpired` and `elapsedMs`, and no event content.
- Client read: snapshot (the server joins and gunzips the chunks; the client gets the raw Yjs state) plus updates after `snapshotSeq`. A client whose last `seq` is below `snapshotSeq` loads the snapshot.
- Client local copy: IndexedDB database `family-hub`, object stores `documents` (key `docId`: `snapshot`, `seq`), `pending` (key auto: `docId`, `update`, `createdAt`, index on `docId`) and `meta` (key `owner`: `householdId`, `memberId`), database version 2. The connection closes on `versionchange` and reopens on the next call, so sign-out can delete the database. `clearLocalData` resolves on delete success, and rejects with `AppError` `INTERNAL` when the delete stays blocked for 5 s; sign-out still ends the session and rejects. On session start `claimLocalData` clears the local copy when the stored owner differs from the signed-in `householdId` and `memberId` (or none is stored), then records the owner; a failed claim shows the session error state. Known limit: the claim is not atomic across tabs. When two members start in two tabs at once, the clear and the owner write can interleave; the next start sees a different owner and clears again, so it fails closed. Upgrade path: serialise the claim with a Web Lock. Code: `apps/web/src/documents/` (`DocumentStorage`, `createIndexedDbDocumentStorage`, `createDocumentStore`). `commitLocalChange` writes the `documents` record and one `pending` record in one transaction. `commitRemote` writes the `documents` record; with `dropPending: true` it also removes the `pending` records of that `docId` in the same transaction (`replaceState`). On open the store loads the snapshot and re-applies every pending update. When a commit in `edit` or `applyRemote` fails, the store rebuilds its state from storage and rethrows. Pending updates are sent at once when online and shown as "will sync".
- Offline: lists writable, calendar read-only. The client blocks calendar writes while offline.

Audit: the `audit` Lambda reads the DynamoDB stream for `UPD#` items, applies the update to the previous state, and writes one `AUDIT#` item per changed field. A delete is the field `deleted` going from `false` to `true`; `deletedAt` and the other bookkeeping fields (`id`, `createdAt`, `createdBy`, `lastChangedAt`, `lastChangedBy`) are never audited. A field removed from an entity is reported as the change to the value the reader returns for a missing field (for example `Wholemeal` to an empty string). An entity removed from the document whole (not a field, not the `deleted` flag) is one item with `field` = `removed`, `oldValue` = its last values as JSON text (bookkeeping fields left out, cut to 200 characters) and `newValue` = `null`. The API rejects such updates, so it appears only for an update stored by another path. Tests replay a 4,000-event calendar and a 199-update tail and require the time at ten times the local speed to stay under half of the 60 s timeout. Memory is not asserted.

Provider boundary: connectors write to `cal` as a peer (client id `cli_worker`). A provider sync writes only the fields whose value differs from the `LINK#` base. Echoes of their own pushes produce no update.

Run order of one `sync.calendar` job (FH-85): take the lease; pull with the sync token; for every changed remote event and every hub event that differs from its base, call `mergeEventFields` once; write the hub side, then the Google side (patch with `If-Match`); rewrite the `LINK#` base and `baseAt`; release the lease. A job with `reason: 'hub_change'` does the same for its one `eventId`. A lease miss re-sends the job with `DelaySeconds = HUB_CHANGE_LEASE_RESEND_SECONDS`, at most `HUB_CHANGE_LEASE_RESEND_MAX` times (`attempt` is the counter). Hub events made by a profile-only member, or by a member with no Google calendar, stay in family-hub. The Google-side "this and following" split is FH-86; the hub-side split is not in v1 (R2).

Recurrence helpers (`packages/core/src/recurrence/`, FH-157): `expandRecurrence({ event, window })` with `event` typed `Pick<CalendarEvent, 'allDay' | 'startUtc' | 'endUtc' | 'startDate' | 'endDate' | 'tz' | 'recurrence'>`, and `listOccurrences({ events, window, viewerTz })`, both returning `EventOccurrence[]` (section 6). The cap is `MAX_OCCURRENCES_PER_EXPANSION`. `UNTIL` convention: for a timed event the local `23:59` of the end date converted to UTC (`FREQ=WEEKLY;UNTIL=20270201T125900Z`); for an all-day event the date (`UNTIL=20270201`). FH-70 calls `expandRecurrence` and writes no second expansion.

Not in the MVP (R2): the `purge` Lambda build (household delete removes every item with `pk = HH#<hhId>` and the S3 prefix `<hhId>/`), purge of deleted tombstones, an audit read route, a time zone picker for events.

## 10. API

REST, JSON, base path `/api`, served by the `api` Lambda (Hono) behind CloudFront `/api/*`. Request and response schemas are Zod schemas in `packages/core/src/api/<resource>.ts`; handlers and `api-client` both derive types from them. Names below are the schema names.

Common:
- Success: status 200 (or 201 on create, 204 on empty), the body is the response schema itself (no envelope).
- Headers in: `Authorization`, `X-Client-Id` (`cli_...`, required), `X-Admin-Confirmation` (when required). Header out: `X-Request-Id`.
- Auth column: `public`; `user` (valid JWT, household not required); `member:<permission>`; `device:<permission>`; `member|device:<permission>`; `device` (a device principal acting on its own id).
- Public routes and the API Gateway stage throttle (rate 20, burst 40): a 429 from the stage passes through unchanged.
- Household routes need no household id in the path.

Session and health

| Method | Path | Auth | Request | Response |
|---|---|---|---|---|
| GET | `/api/health` | public | none | `HealthResponse` |
| GET | `/api/session` | user | none | `SessionResponse` (a `Session`; device principals also return `deviceId`) |

Household, members, profiles

| Method | Path | Auth | Request | Response |
|---|---|---|---|---|
| POST | `/api/household` | user | `CreateHouseholdRequest` (`name` 1 to 40, `homeTz`, `profile`: `displayName` 1 to 30, `colour`). Needs a `found` invite claimed by the caller (`claimantSub` equals the token `sub`): none or not claimed by the caller answers 403 `FORBIDDEN`, past `expiresAt` 410 `INVITE_EXPIRED`, an existing household 409 `HOUSEHOLD_EXISTS`. The same transaction moves the invite to `used`, removes its claim keys and writes the `HH#<hhId>` / `INDEX` marker | `HouseholdResponse` (201) |
| GET | `/api/household` | member\|device:`household:read` | none | `HouseholdResponse` (`household`, `members`: `MemberWithProfile[]`, `liveInvite?`: `inviteId`, `status`, `expiresAt`, or `null` when there is none; present only for a caller with `member:invite`, absent for any other caller and for a device) |
| PATCH | `/api/household` | member:`household:update` | `UpdateHouseholdRequest` (`name?`, `homeTz?`, `weekStartsOn?`) | `HouseholdResponse` |
| POST | `/api/members` | member:`member:manage` | `CreateMemberRequest` (profile with no sign-in: `displayName`, `colour`) | `MemberWithProfileResponse` (201) |
| PATCH | `/api/members/{memberId}` | member:`member:manage` | `UpdateMemberRequest` (`role?`) | `MemberWithProfileResponse` |
| DELETE | `/api/members/{memberId}` | member:`member:manage` | query `DeleteMemberQuery` (`eventsAction`: `reassign` or `delete`, `reassignTo?`) | 204 |
| PUT | `/api/members/{memberId}/profile` | member:`profile:edit:own` or `profile:edit:any` | `UpdateProfileRequest` (`displayName`, `colour`, `avatarKey?`, `pin?`: 4 to 6 digits, accepted for any member on their own profile, FH-101) | `MemberWithProfileResponse` |
| POST | `/api/members/{memberId}/avatar-upload` | member:`profile:edit:own` or `profile:edit:any` | `AvatarUploadRequest` (`contentType`: `image/jpeg` or `image/png`, `sizeBytes` up to 2,000,000) | `AvatarUploadResponse` (`uploadUrl`, `avatarKey`) |
| GET | `/api/members/{memberId}/avatar` | member\|device:`household:read` | none | 302 to a short-lived S3 URL |

Invites

| Method | Path | Auth | Request | Response |
|---|---|---|---|---|
| POST | `/api/invites` | member:`member:invite` | `CreateInviteRequest` (`expiresInHours?`, default 72) | `InviteResponse` (`inviteId`, `url`, `expiresAt`) |
| DELETE | `/api/invites/{inviteId}` | member:`member:invite` | none | 204. Outcomes in invite and member rules |
| GET | `/api/invites/{token}` | public | none | `InvitePreviewResponse` (`kind`, `householdName` or null, `status`, `expiresAt`; nothing else) |
| POST | `/api/invites/{token}/join` | public | `JoinInviteRequest` (`username`) | `JoinInviteResponse` (`temporaryPassword`, `Cache-Control: no-store`). Rules in the `join` bullet below |
| POST | `/api/invites/{token}/accept` | user | `AcceptInviteRequest` (`profile`: `displayName`, `colour`) | `SessionResponse` |

Invite link: `<webOrigin>/join/<token>`. An invite makes one new member with a login. Error codes: `INVITE_NOT_FOUND` (404), `INVITE_EXPIRED` (410), `INVITE_USED` (409), `INVITE_KIND` (409), `INVITE_CONFLICT` (409).

Invite status: `open`, `claimed`, `used`, `revoked`, `expired`.
- `open`: created, not claimed, before `expiresAt`.
- `claimed`: `join` created the login `claimedUsername` with the `sub` `claimantSub`. `accept` has not run and the profile step is not complete.
- `used`: `accept` succeeded (the profile step is complete). `GET /api/invites/{token}` returns `used` only from this point, or for an invite whose stored status is `used`.
- `revoked`: cancelled, or replaced by a newer invite.
- `expired`: `expiresAt` has passed and the invite is `open` or `claimed`. Expiry applies to a claimed invite too.
- `GET /api/invites/{token}` returns `kind`, `householdName` (null for kind `found`), `status` and `expiresAt`, the same four fields for every status and for every caller. It reads no identity for the status: an anonymous caller, the claimant and any other caller get the same answer. A `claimed` invite answers `claimed`. The body never holds `claimedUsername`, a name, `usedBy` or any other field, and the status code does not differ by caller. An `open` or `claimed` invite whose `expiresAt` has passed answers `expired`. Token lookup order: the primary key read `INVITE#<sha256(token)>` / `INVITE#found` first, then the GSI1 read `gsi1pk = INVITE#<sha256(token)>` (kind `member`); both must miss for 404 `INVITE_NOT_FOUND`. After a GSI1 hit (eventually consistent) the route reads the item again by primary key with `ConsistentRead` and uses only that read for every check and conditional write; a missing item on that read is 404 `INVITE_NOT_FOUND`. The route never reads a bearer token. The status function is `getInviteStatus(invite, now)` in `packages/core/src/domain/invite.ts`: it returns `expired` for a stored `open` or `claimed` invite whose `expiresAt` is not after `now`, and the stored status otherwise.
- `POST /api/invites/{token}/join` is single use. Check order (first failure answers): 1. token is not 43 base64url characters: 404 `INVITE_NOT_FOUND`. 2. token lookup misses (lookup order and consistent re-read as above): 404 `INVITE_NOT_FOUND`, and no counter is written (tokens are 32 random bytes and unguessable). 3. more than 10 `join` calls for this invite in the hour: 429 `RATE_LIMITED`. The count is an atomic `ADD count 1` on `joinRateLimitKey(householdId, tokenHash, yyyyMMddHH)` (household partition for kind `member`, the found invite's own partition for kind `found`, `ttl` 2 hours); every call that reaches this step counts, whatever the invite status, and the stage throttle applies as well. Accepted trade-off: a leaked link lets anyone use the 10 calls of the hour and block the real claimant for that hour. 4. `username` is not 3 to 32 characters of letters, digits, `.`, `_` and `-`, is email-shaped, or starts with a federated provider prefix (`Google_`, `SignInWithApple_`; the list is a constant in `packages/core`): 400 `VALIDATION_FAILED`. 5. stored status `used` or `revoked`: 409 `INVITE_USED`. 6. `expiresAt` not in the future (status `open` or `claimed`): 410 `INVITE_EXPIRED`, so a claimed and expired invite answers `INVITE_EXPIRED`. 7. status `claimed` and unexpired: 409 `INVITE_USED`, no Cognito call. 8. status `open`: claim it, a conditional write on `status = open` that sets `status = claimed`, `claimedUsername`, `claimedAt`, `claimPending = true` and the GSI2 keys (the claim is written before the login exists); when it fails (another `join` or a revoke won) the answer is 409 `INVITE_USED`. Then `AdminCreateUser` creates the login with the custom attribute `custom:inviteId` = `inviteRef` of the invite. `UsernameExistsException` releases the claim and answers 400 `VALIDATION_FAILED` with `issue: 'username_taken'`. Any other Cognito failure releases the claim and answers 500 `INTERNAL`. A release is a write conditional on `status = claimed` and the same `claimedAt` that sets `status = open` and removes `claimedUsername`, `claimedAt`, `claimPending`, `claimantSub` and the GSI keys (`gsi1pk` and `gsi1sk` too for kind `found`). On success `join` writes `claimantSub` (the `sub` of the created user) and removes `claimPending` with a write conditional on `status = claimed` and the same `claimedAt`, and answers 200 `{ temporaryPassword }` with `Cache-Control: no-store`. The API generates the temporary password: 32 random characters that meet the pool policy. `AdminCreateUser` uses `MessageAction: 'SUPPRESS'`. The password is never logged. The pool's `tempPasswordValidity` is 1 day and an invite lives up to 7 days, so `join` sets the login's own password at once: `AdminSetUserPassword` with `Permanent=true` and the same password, so the temporary password never expires on the claimant. When that write fails (revoked or released meanwhile) `join` deletes the user it just created in this call, by the username it created, with `AdminDeleteUser` and answers 409 `INVITE_USED`. A repeat never resets a password. Every status change is a conditional write on the expected current status and on `claimedAt` where it applies. A revoke sets `revoked` only from `open` or `claimed`.

Invite flow (screen U4). Every step is a web route under the invite link, so the token survives a reload:
1. `/join/<token>`: the invite page. It reads `GET /api/invites/{token}` and shows by `status`: `open`: the heading "You're invited to join <household name>", the expiry and one button, "Accept invite" (no form). `claimed`: the same heading and one button, "Sign in", which goes to `/join/<token>/sign-in`; it shows no username; a signed-in member with no household on a `claimed` invite goes on to step 4 (step 2 skips). `used`, `revoked`, `expired`, unknown token, or a signed-in caller who already has a household: the message for that state and no button. The page never shows "Accept invite" for `claimed`.
2. `/join/<token>/sign-in`: screen U1 with an invite banner above the form. The invitee signs in with an existing username and password, or taps "Create account" (shown only when the invite is `open`). For a `claimed` invite the route is the way back for the claimant: after sign-in the web app goes to step 4. `/join/<token>/sign-in` does not depend on the preview status. A signed-in member with no household skips this step.
3. `/join/<token>/create`: username and password. It is reachable only under an invite link. It calls `POST /api/invites/{token}/join`, signs in to Cognito with the returned password (no challenge, the login is permanent), changes it to the typed password with `ChangePassword` (sent to Cognito only), and continues to step 4.
4. `/join/<token>/profile`: "Your name" and the colour control of U2. `accept` requires `profile` (`displayName`, `colour`), and a login that has no household has no profile, so the form is always shown. The invitee sends `POST /api/invites/{token}/accept` and lands on the household home. A caller who is not the claimant of a `claimed` invite gets 409 `INVITE_CONFLICT`, and the web app shows "This invite was taken by another account" on the invite page.
- Federated sign-in on step 2 stores the token in `sessionStorage` (`invite-token`) before the redirect and returns to `/join/<token>/profile`. The token is removed after accept or on a terminal invite error.
- `POST /api/invites/{token}/accept` check order (first failure answers): 1. token is not 43 base64url characters or the lookup misses (lookup order and consistent re-read as for `GET`): 404 `INVITE_NOT_FOUND`. 2. kind `found`: 409 `INVITE_KIND`, nothing written (only `POST /api/household` consumes it). 3. stored status `used` or `revoked`: 409 `INVITE_USED`. 4. `expiresAt` not in the future: 410 `INVITE_EXPIRED`, for a claimed invite too (the inviter sends a new link). 5. the caller's login lock `USER#<sub>` / `HOUSEHOLD` exists: 409 `HOUSEHOLD_EXISTS`. 6. status `claimed` and the caller's verified `sub` differs from `claimantSub` (an absent `claimantSub` differs from every caller): 409 `INVITE_CONFLICT`. 7. `custom:inviteId` is read with `AdminGetUser` on the `username` claim of the verified access token (every route takes access tokens only). When the attribute is absent (a federated login) the step passes. When it equals this invite's `inviteRef` the step passes (steps 3 to 6 checked this invite). Otherwise the named invite is read by primary key with `ConsistentRead` (a missing item is dead). When it is dead (stored `used` or `revoked`, `expiresAt` not in the future, or missing) the caller has no household profile (step 5 passed), so the login is an orphan of a dead invite: `accept` deletes it with `AdminDeleteUser` (`username` claim), writes nothing else, and answers 410 `INVITE_EXPIRED` with the message "This sign-up ended. Ask for a new invite and sign up again." (the cleanup job deletes the same orphan on its schedule). When the named invite is live (`open` or `claimed`, unexpired), or claimed by another account, it answers 409 `INVITE_CONFLICT`. 8. succeeds. The write is one `TransactWriteItems`: the member, the profile and the login lock (condition `attribute_not_exists(pk)`, else `HOUSEHOLD_EXISTS`); the invite to `used` (`usedBy`, GSI keys removed), conditional on the read `status` and `claimedAt` and, for a claimed invite, on `claimantSub` equal to the caller's `sub`, so the whole write fails when the invite is no longer `claimed` (a revoke or the cleanup ran first) and re-runs the check order from step 3 after a re-read; and LIVE `inviteId` cleared when it names this invite, with a condition on the `inviteId` read; the invite is also conditioned on `expiresAt` being after the write time, so a member is never created for an invite that expired while `accept` ran; the member limit stays with FH-39. A person who created the login and left before step 4 signs in on step 2 with the chosen password and finishes.
- A claimant who never changed the returned password keeps it and can still sign in on step 2. The link cannot be reused. The inviter cancels the invite and sends a new link. A scheduled job (issue #197, `deleteUnfinishedInviteUsers`, every 15 minutes) calls `listHouseholdIds`, then queries `CLEANUP#<hhId>` for each household and `CLEANUP#found`, for items with `claimedAt` more than 5 minutes ago, and handles each item by the first case that matches:
  1. Status `revoked`, or `claimed` with `expiresAt` not in the future: delete the login, then remove `gsi2pk` and `gsi2sk` (and `gsi1pk` and `gsi1sk` for kind `found`) with a write conditional on the same status and `claimedAt`. The login is found with `AdminGetUser` on `claimedUsername` and is deleted with `AdminDeleteUser` only when its `custom:inviteId` equals the invite's `inviteRef` and, when `claimantSub` is set, its `sub` equals `claimantSub`; a missing user counts as deleted. When `USER#<sub>` / `HOUSEHOLD` exists for that `sub` the job deletes nothing and only removes the keys. When the delete fails the keys stay and the next run retries.
  2. Status `claimed`, unexpired, `claimPending` true (the route stopped between the claim and the write of `claimantSub`): the login is found the same way and deleted when `custom:inviteId` matches, then the job releases the claim with the conditional write described under `join` (same `claimedAt`, `claimPending` true).
  3. Status `claimed`, unexpired, `claimPending` absent: left alone.
  A user that does not match is never deleted.
- Revoking a `claimed` invite (cancel or replace) is one `TransactWriteItems`: the invite moves `claimed` to `revoked` (condition: `status = claimed` and the `claimedAt` read; `gsi2pk`, `gsi2sk`, `claimedUsername`, `claimPending` and `claimantSub` are kept) and, when `claimantSub` is set, a condition check that `USER#<claimantSub>` / `HOUSEHOLD` does not exist, and LIVE `inviteId` is cleared in the same transaction when it names this invite (condition: the `inviteId` read). All hold or neither is written. When it fails the route reads the invite again and answers by the DELETE order (`used` is 409 `INVITE_USED`); a second failure is 409 `INVITE_CONFLICT`. After the transaction the route runs the login delete of case 1 of the cleanup (`AdminGetUser` on `claimedUsername`, `AdminDeleteUser` when `custom:inviteId` and, when set, `sub` match), then removes the GSI2 keys with a write conditional on `status = revoked` and the same `claimedAt`. The revoked login's tokens stay valid until they expire (at most the access token lifetime, 1 hour), but the API denies them because the household profile is missing. When the delete or the key removal fails the route logs it and still answers 204; the invite stays in `CLEANUP#<hhId>` and the cleanup of #197 finishes it. When `claimantSub` is absent (`join` has not written it) the route deletes nothing: the `join` confirm write fails and `join` deletes its own user, or the cleanup deletes the login by `custom:inviteId`. Race with an `accept` of another invite: `accept` of any other invite answers 409 `INVITE_CONFLICT` while the login's invite is live and deletes the login when it is dead (step 7), so the claimant cannot gain a household through another invite. An `accept` of this invite and a revoke both condition on `status = claimed` and the same `claimedAt`, and `accept` also on `claimantSub`, so exactly one wins: a login never has a household and a deleted login at once.
- The claimant is identified by the `sub` claim of the verified bearer token compared with `claimantSub`. `claimedUsername` is used for the `found` lookup and is never compared for `accept`. A username may not start with a federated provider prefix (`Google_`, `SignInWithApple_`).
- `POST /api/household` finds the caller's invite through `gsi1pk = USER#<username>`, `gsi1sk = INVITE#found`. It reads exactly one item and requires exactly one claimed `found` invite whose `claimantSub` equals the caller's `sub` and whose `getInviteStatus` is `claimed`: a past `expiresAt` answers 410 `INVITE_EXPIRED`. A login that joined through a `member` invite, or that has no claimed `found` invite (a federated login included), answers 403 `FORBIDDEN`. In one `TransactWriteItems` it creates the household, the first member and the login lock, and moves the invite to `used` (`usedBy` = the new member) with its GSI1 and GSI2 keys removed, conditional on `status = claimed`, the read `claimedAt` and `claimantSub` equal to the caller's `sub`. A `found` invite has no revoke route: an unused link stays valid until `expiresAt`, set by `pnpm admin:invite --hours` (accepted).
- Found invite steps: the same routes 1 to 3. After the password change the web app goes to `/` (U2), calls no `accept`, and removes the token. Federated sign-in is not offered for kind `found`.
- Token exposure: the web app sends `Referrer-Policy: no-referrer` on every response (CloudFront response headers policy, issue #37). Pages under `/join/` make no request to another origin. No response body is logged (API Gateway execution logging and X-Ray stay off), because `POST /api/invites` returns the full link. API access logs and application logs replace the token with `:token` in `/join/<token>...` and `/api/invites/{token}...` paths. CloudFront standard logging stays off, and no log or metric dimension holds a `/join/<token>` or `/api/invites/{token}` path.
- Cognito self sign-up stays off. The only route that creates a native login is `POST /api/invites/{token}/join`. Cognito creates a federated login on the first Google sign-in; it has no household and no `found` claim, so `POST /api/household` and `GET /api/household` answer it 403 `FORBIDDEN`.

Invite and member rules:
- A household has at most one live invite (`open` or `claimed`, `expiresAt` in the future), named by the item `HH#<hhId>` / `INVITE#LIVE`. The LIVE item is stale when any of these holds: its `ttl` is in the past; it has no `inviteId`; the invite it names does not exist; that invite is `used` or `revoked`; that invite's `expiresAt` is not in the future. Nothing runs at expiry: a stale item is replaced by the next create, cleared by the next `liveInvite` read, or deleted by its `ttl`.
- `POST /api/invites` reads the LIVE item and the invite it names, then writes one `TransactWriteItems`. Live invite named: set that invite to `revoked` (condition: the `status` and `claimedAt` read; for a `claimed` invite the same transaction, claimant check, login delete and key removal as under revoking a `claimed` invite), put the new invite, and set LIVE `inviteId` and `ttl` (condition: `inviteId` equals the value read). Stale item with no `inviteId`: no revoke and no invite check, and the LIVE condition is `attribute_not_exists(inviteId)`. Other stale item: the same, with no revoke, and the LIVE condition is `inviteId` equals the value read plus a condition check on the named invite that holds only when the item does not exist, or its `status` is `used` or `revoked`, or its `expiresAt` is not after the read time. No LIVE item: put it with `attribute_not_exists(pk)`. Any failed condition answers 409 `INVITE_CONFLICT` and writes nothing; the web app retries once. Of two simultaneous creates one wins and the other answers `INVITE_CONFLICT`. An expired invite keeps its stored status; its claimant login is left to the cleanup of #197.
- `GET /api/household` `liveInvite` is `null` for a caller with `member:invite` when the LIVE item is absent or stale. On a stale item it also clears `inviteId` with a write under the same conditions as create; a failed clear is ignored and the answer stays null. Otherwise it carries `inviteId`, `status` and `expiresAt` for a caller with `member:invite`. The People panel shows "Cancel invite" only when `liveInvite` is not null, without the link.
- `DELETE /api/invites/{inviteId}` (caller needs `member:invite`, the admin permission of create) check order: 1. no or invalid credentials: 401; without the permission: 403 `FORBIDDEN`. 2. `inviteId` is not `inv_` plus a ULID, or `HH#<caller hhId>` / `INVITE#<inviteId>` does not exist (an invite of another household is this case): 404 `INVITE_NOT_FOUND`. 3. stored status `used`: 409 `INVITE_USED`, nothing written. 4. `revoked`: 204, nothing written (idempotent). 5. `expiresAt` not in the future (`open` or `claimed`): 204, the status is unchanged, and LIVE `inviteId` is cleared when it names this invite (a failed clear condition is ignored and the answer stays 204). 6. `claimed`: set `revoked` (condition: `status = claimed` and the `claimedAt` read), clear LIVE `inviteId` when it names this invite, as the transaction described under revoking a `claimed` invite, then the claimant login delete; 204. 7. `open`: set `revoked` (condition: `status = open`), clear LIVE the same way; 204. When the LIVE item names another invite or none, the route does not write it. When a condition in step 6 or 7 fails, the route reads the invite once more and answers by the order above; `used` answers 409 `INVITE_USED`, and a second failure answers 409 `INVITE_CONFLICT`.
- `expiresInHours` is `INVITE_EXPIRES_HOURS_MIN` to `INVITE_EXPIRES_HOURS_MAX` (1 to 168, default 72).
- A token that is not 43 base64url characters answers 404 `INVITE_NOT_FOUND` before any database read.
- Member names are unique among people who are not removed, compared case-insensitively on trimmed text. A household holds at most `MEMBER_LIMIT` (20) such people: 400 `VALIDATION_FAILED`, `details: [{ path: 'members', issue: 'limit_reached' }]`.
- Removing the last admin answers 409 `LAST_ADMIN`. Any other member, admins included, can be removed by an admin.
- Member request schemas are strict (`unrecognized_keys`). The profile schema gains `pin` in FH-101 for every member.
- `GET /api/members/{id}/avatar` is read by the web app with `fetch` and shown through a `blob:` URL. `POST /api/members/{id}/avatar-upload` signs `ContentType` and `ContentLength` (at most `AVATAR_MAX_BYTES`); `PUT .../profile` checks the object with `HeadObject`.
- Sign-in: federated sign-in (Google first, #163) is shown only for a provider in `RuntimeConfig.signInProviders` and uses the Cognito hosted login (authorization code with PKCE); the email code form is our own (FH-36, `USER_AUTH` flow). Cognito session validity is `AUTH_SESSION_VALIDITY_MINUTES`.

Devices and tablet pairing

| Method | Path | Auth | Request | Response |
|---|---|---|---|---|
| POST | `/api/devices/pairings` | public (rate limited) | `CreatePairingRequest` (`clientId`) | `CreatePairingResponse` (`pairingId`, `code` 6 digits, `pollSecret`, `expiresAt`) |
| GET | `/api/devices/pairings/{pairingId}` | public, header `X-Poll-Secret` | none | `PairingStatusResponse` (`status`: `pending`, `approved`, `expired`; `deviceToken` once) |
| POST | `/api/devices/pairings/approve` | member:`device:pair` | `ApprovePairingRequest` (`code`, `name`) | `DeviceResponse` (201) |
| GET | `/api/devices` | member:`device:pair` | none | `DeviceListResponse` |
| DELETE | `/api/devices/{deviceId}` | member:`device:revoke`, or `device` for its own id with `X-Admin-Confirmation` | none | 204 |
| POST | `/api/devices/browser` | member:`household:read` | `RegisterBrowserRequest` (`name`, `push?`: `endpoint`, `p256dh`, `auth`) | `DeviceResponse` |
| PUT | `/api/devices/{deviceId}/push-subscription` | member:`reminder:manage:own` | `PushSubscriptionRequest` | 204 |
| DELETE | `/api/devices/{deviceId}/push-subscription` | member:`reminder:manage:own` | none | 204 |
| POST | `/api/devices/confirm-admin` | device:`household:read` | `ConfirmAdminRequest` (`memberId`, `pin` or `password`) | `AdminConfirmationResponse` (`confirmationToken`, `expiresAt`) |

Route owners: pairing routes, `GET /api/devices`, `DELETE /api/devices/{deviceId}` and the `Device` auth scheme: FH-100. `confirm-admin`: FH-57. Browser registration and push-subscription routes: FH-72. Tablet pairing code: `PAIRING_TTL_MINUTES`, polled every `PAIRING_POLL_SECONDS`; device name up to `DEVICE_NAME_MAX_LENGTH`.

Documents (calendar events and list items are edited here, not through separate event or item routes)

| Method | Path | Auth | Request | Response |
|---|---|---|---|---|
| GET | `/api/docs/{docId}` | member\|device:`event:read` for `cal`, `list:read` for lists | none | `DocumentStateResponse` (`docId`, `seq`, `snapshotSeq`, `snapshot` base64 of the raw Yjs state or null (the server joins and gunzips the `SNAP#` chunks), `updates`: `{ seq, update }[]`). A list with no updates returns `seq: 0` and no snapshot |
| GET | `/api/docs/{docId}/updates` | same | query `after` (seq) | `DocumentUpdatesResponse` (`seq`, `snapshotSeq`, `updates`) |
| POST | `/api/docs/{docId}/updates` | `event:create`, `event:edit:*`, `event:delete:*` for `cal`; `list:edit` for lists (checked by the rule check; a `cal` caller with none of the event permissions, or a list caller without `list:edit`, gets `FORBIDDEN` before the body is read) | `AppendUpdateRequest` (`update` base64) | `AppendUpdateResponse` (`seq`, `openItemCount`) |

Lists

| Method | Path | Auth | Request | Response |
|---|---|---|---|---|
| GET | `/api/lists` | member\|device:`list:read` | query `includeArchived?` | `ListListResponse` |
| POST | `/api/lists` | member:`list:create` | `CreateListRequest` (`title` up to `LIST_TITLE_MAX_LENGTH`, `kind`) | `ListResponse` (201). Writes only the `LIST#` item |
| PATCH | `/api/lists/{listId}` | member:`list:create` | `UpdateListRequest` (`title?`, `archived?`) | `ListResponse`. Not used by the MVP UI (R2) |
| DELETE | `/api/lists/{listId}` | member:`list:delete` | none | 204 (starts 30-day grace; sets `deleted` on the list item and document meta) |

Reminders and notification settings

| Method | Path | Auth | Request | Response |
|---|---|---|---|---|
| GET | `/api/reminders/pending` | member:`household:read` | query `since?` | `PendingRemindersResponse` (`reminders: Reminder[]`, missed or unacknowledged). Owner FH-93 |
| POST | `/api/reminders/{reminderId}/acknowledge` | member:`household:read` | none | 204. Owner FH-94 |
| GET | `/api/notification-settings` | member:`reminder:manage:own` | none | `NotificationSettingsResponse` (`NotificationSettings` plus `pushStatus`: `granted`, `denied`, `unsupported`, `not_asked`) |
| PUT | `/api/notification-settings` | member:`reminder:manage:own` | `UpdateNotificationSettingsRequest` | `NotificationSettingsResponse` |

Owners: `GET /api/reminders/pending` and `GET`, `PUT /api/notification-settings`: FH-93; devices routes: FH-72. `PUT /api/notification-settings` answers `VALIDATION_FAILED` when exactly one quiet-hours time is set or start equals end. A caller with no member identity (a screen device) gets `FORBIDDEN` from either notification-settings route.

Calendar connections

| Method | Path | Auth | Request | Response |
|---|---|---|---|---|
| GET | `/api/sync-status` | member\|device:`household:read` | none | `SyncStatusResponse` (FH-81) |
| GET | `/api/connections` | member:`connection:manage` | none | `ConnectionListResponse` |
| POST | `/api/connections/google/start` | member:`connection:manage` | `StartGoogleConnectRequest` (`returnPath`: a single-slash local path, else 400 `VALIDATION_FAILED`) | `StartGoogleConnectResponse` (`authorizationUrl`) |
| GET | `/api/connections/google/callback` | public (signed `state`) | query `code`, `state` | 302 to `<webOrigin><returnPath>`. Grants missing a calendar scope: 400 `CONNECTION_SCOPES_MISSING`. Another member of the household already connected that Google account: 400 `VALIDATION_FAILED`, issue `account_already_connected` |
| GET | `/api/connections/{connectionId}/calendars` | member:`connection:manage` | none | `RemoteCalendarListResponse` |
| PUT | `/api/connections/{connectionId}/calendars` | member:`connection:manage` | `SelectCalendarsRequest` (`calendars`: `{ remoteCalendarId, showOnWall }[]`) | `ConnectionResponse` |
| POST | `/api/connections/{connectionId}/sync` | member:`connection:manage` | none | `SyncRequestedResponse` (202) |
| DELETE | `/api/connections/{connectionId}` | member:`connection:manage` | query `removeEvents` (`true` default; `false` answers 400 `VALIDATION_FAILED`) | 204. Owner FH-160 |
| POST | `/api/hooks/google` | public (headers `X-Goog-Channel-Id`, `X-Goog-Channel-Token`; auth by the channel token, FH-83) | none | 200 with empty body, always |

List document creation: the `DOC#lst_<id>` meta is created by the append Lambda on the first update, only if the `LIST#` item exists in the principal's household; otherwise 404 `NOT_FOUND` and nothing is stored. Item titles are at most `LIST_ITEM_TITLE_MAX_LENGTH`.

R2 routes (names reserved, not built in the MVP): `POST /api/exports` (`export:run`), `DELETE /api/household` (starts the 30-day grace), `POST /api/household/restore`.

Web routes (not API): `/` (Today), `/week`, `/calendar`, `/lists`, `/lists/<listId>`, `/settings`, `/join/<token>`, `/join/<token>/sign-in`, `/join/<token>/create`, `/join/<token>/profile`, `/screen/setup`, `/screen/tips`, `/events/new` (query `date=YYYY-MM-DD`), `/events/:eventId`, `/events/:eventId/edit`, `/auth/callback`, `/signed-out`. `/calendar` takes `?view=day|week|month&date=YYYY-MM-DD` (default `view=day`, today's date in the viewer's zone) and `?event=<eventId>&occurrence=<occurrenceKey>&reminder=<reminderId>`, which opens the event detail through `openEventDetail(eventId, occurrenceKey)` (FH-48; link owner FH-94). `/settings` is screen U18; FH-72 and FH-93 render in it. Sign-in: see invite and member rules above.

## 11. Errors

Response shape for every non-2xx (`ErrorResponseSchema` in `core`):

```json
{
  "error": {
    "code": "VALIDATION_FAILED",
    "message": "endUtc must be after startUtc",
    "requestId": "7f1c0e2a-4c5b-4c1a-9a3e-0d7d5c1f2b10",
    "details": [{ "path": "endUtc", "issue": "before_start" }]
  }
}
```

- `code` is stable and in `ErrorCode` (a string union in `core`). `message` is English developer text. The UI shows `messages.errors.<code>` (section 16), never `message`.
- `details` is optional: `{ path: string; issue: string }[]` for validation, otherwise an object with named fields. Issue names in use: `before_start`, `limit_reached` (path `members`), `not_supported` (path `pin`), `account_already_connected`, `username_taken` (path `username`), `unrecognized_keys`.
- A 429 from the API Gateway stage throttle passes through unchanged (no `ErrorResponse` body).
- The documents client maps a 429 without an `ErrorResponse` body to `RATE_LIMITED`, a rejected or throwing `getAuthHeader` to `UNAUTHENTICATED` (an `AppError` it throws keeps its code), and a throwing `fetch` to `NETWORK`. It strips trailing slashes from `baseUrl`.
- A request that the Lambda request authorizer refuses returns API Gateway's own 401 or 403 body, not `ErrorResponse`, and has no `X-Request-Id`. The web client maps it to `UNAUTHENTICATED`.

| Code | HTTP | Meaning |
|---|---|---|
| `UNAUTHENTICATED` | 401 | no or invalid credentials |
| `TOKEN_EXPIRED` | 401 | JWT expired; client refreshes |
| `DEVICE_REVOKED` | 401 | device token no longer valid |
| `FORBIDDEN` | 403 | principal lacks the permission |
| `ADMIN_CONFIRMATION_REQUIRED` | 403 | tablet action needs `X-Admin-Confirmation` |
| `ADMIN_CONFIRMATION_INVALID` | 403 | wrong PIN or expired token |
| `NOT_FOUND` | 404 | no such item, or it belongs to another household |
| `VALIDATION_FAILED` | 400 | body, query or path failed its schema or a rule |
| `CONFLICT` | 409 | state changed; retry after reload |
| `HOUSEHOLD_EXISTS` | 409 | user already has a household |
| `LAST_ADMIN` | 409 | cannot remove or demote the last admin |
| `INVITE_NOT_FOUND` | 404 | token unknown |
| `INVITE_EXPIRED` | 410 | past `expiresAt`, for `open` and `claimed` invites, on `join`, `accept` and `POST /api/household`; `accept` by a login whose own invite is dead (the orphan login is deleted) |
| `INVITE_USED` | 409 | invite is `used` or `revoked`; `join` of a `claimed` unexpired invite or a lost claim race; `DELETE` of a `used` invite. Changed from 410 (FH-148) |
| `INVITE_KIND` | 409 | `accept` of an invite of kind `found`. New (FH-148) |
| `INVITE_CONFLICT` | 409 | another create or revoke changed the live invite (retry once); `accept` of a `claimed` invite by a login that is not the claimant, or by a login whose own invite is still live. New (FH-148) |
| `PAIRING_EXPIRED` | 410 | code older than 10 minutes |
| `PAIRING_CODE_INVALID` | 404 | code not found |
| `DOCUMENT_UPDATE_REJECTED` | 422 | rule check failed on an update. Text: `That change is not allowed. Your copy was reset to the latest version.` |
| `DOCUMENT_TOO_LARGE` | 413 | update over 256 KB. Text: `That change is too large to save.` |
| `CONNECTION_NEEDS_REAUTH` | 409 | provider sign-in expired or revoked |
| `PROVIDER_ERROR` | 502 | Google or CalDAV failed |
| `PROVIDER_RATE_LIMITED` | 503 | provider quota hit |
| `RATE_LIMITED` | 429 | too many requests; `join` after 10 calls for one invite in an hour |
| `INTERNAL` | 500 | unexpected |
| `SERVICE_UNAVAILABLE` | 503 | dependency down, or a transient DynamoDB error that outlasted the retries of `POST /api/docs/{docId}/updates` (#346). The response carries `Retry-After: 1`; the client retries the same update |
| `NETWORK` | none (client-side) | the browser could not reach the API; never sent by the server. `messages.errors.NETWORK` |
| `CONNECTION_SCOPES_MISSING` | 400 | the member did not allow every calendar permission |

Handlers throw `AppError(code, details?)` from `packages/core/src/errors/`; one Hono `onError` maps it to the shape above. Unknown errors become `INTERNAL` and are logged with the `requestId`. Logs are JSON, one line each, with fields `level`, `requestId`, `householdId`, `route`, `code`, `cause`; no tokens, no event contents. `cause` is the error name plus a fixed category, never the error message. An `INTERNAL` or `SERVICE_UNAVAILABLE` line on a route with a `docId` also carries `docId`. An unexpected `INTERNAL` error adds `stack` (up to 12 frames, no message text). An exhausted store retry adds `operation`.

## 12. Feature flags

DECIDED: no flag service and no env-driven flags. One constant object `FEATURE_FLAGS` in `packages/core/src/config/feature-flags.ts`, changed by code and deploy:

| Flag | MVP value | Meaning |
|---|---|---|
| `emailReminders` | `false` | email fallback for reminders (R2) |
| `smsReminders` | `false` | SMS reminders (not planned) |
| `appleCalDavSync` | `false` | Apple connector (start of R2) |
| `householdExport` | `false` | export routes (R2) |

## 13. Environment variables and configuration

Lambda variables (set by CDK; read only in `apps/api/src/config/`):

| Variable | Value |
|---|---|
| `FH_STAGE` | `dev` |
| `FH_REGION` | `us-east-1` |
| `FH_TABLE_NAME` | `family-hub-dev-main` |
| `FH_DOCUMENTS_BUCKET` | documents bucket name |
| `FH_EXPORTS_BUCKET` | exports bucket name |
| `FH_USER_POOL_ID` | Cognito pool id |
| `FH_USER_POOL_CLIENT_ID` | Cognito app client id |
| `FH_WEB_ORIGIN` | `https://<id>.cloudfront.net` (empty on the first deploy) |
| `FH_REALTIME_HTTP_ENDPOINT` | AppSync Events HTTP host name, no `https://` (stack output `RealtimeHttpHost`) |
| `FH_JOBS_QUEUE_URL` | SQS `jobs` |
| `FH_REMINDER_QUEUE_URL` | SQS `reminder-send` |
| `FH_GOOGLE_CLIENT_ID_PARAM` | `/family-hub/dev/google/client-id` |
| `FH_GOOGLE_CLIENT_SECRET_NAME` | Secrets Manager secret `family-hub-dev/google-client-secret` |
| `FH_VAPID_PUBLIC_PARAM` | `/family-hub/dev/vapid/public-key` |
| `FH_VAPID_PRIVATE_PARAM` | `/family-hub/dev/vapid/private-key` |
| `FH_VAPID_SUBJECT_PARAM` | `/family-hub/dev/vapid/subject` |
| `FH_CONNECTION_PARAM_PREFIX` | `/family-hub/dev/connections` |
| `FH_LOG_LEVEL` | `info` |

Local and test only: `FH_DYNAMODB_ENDPOINT` (DynamoDB Local URL), `FH_TEST_TABLE_NAME`, `AWS_PROFILE=<admin-profile>` (deploys only). Soak test only, read only by `e2e/soak/soak-config.ts` (FH-88): `FH_SOAK_API_URL`, `FH_SOAK_COGNITO_DOMAIN`, `FH_SOAK_CLIENT_ID`, `FH_SOAK_REFRESH_TOKEN`, `FH_SOAK_GOOGLE_REFRESH_TOKEN`, `FH_SOAK_GOOGLE_CALENDAR_ID`, `FH_SOAK_SEED`.

Web: the build has no stage-specific variables. The app loads `/config.json` (a `RuntimeConfig`, section 6) at start. The Web stack writes it at deploy. The Vite dev server proxies `/api` to `FH_DEV_API_URL` and serves a local `config.json` from `apps/web/public/config.dev.json`.

HTTP API routes (`infra/lib/api-stack.ts`; the keys are constants in `infra/config/mcp-routes.ts`, which the route throttles of #329 import). Every route is `ANY`, uses the `api` integration and the same Lambda authorizer, and none has `AuthorizationType` `NONE`:

| Route key | Served by |
|---|---|
| `ANY /api/{proxy+}` | the REST API |
| `ANY /mcp` | the MCP transport |
| `ANY /oauth/authorize`, `ANY /oauth/token`, `ANY /oauth/revoke`, `ANY /oauth/register` | the OAuth endpoints, one route each so that a throttle can be set per path |
| `ANY /.well-known/{proxy+}` | the discovery documents |

A path other than `/api/*` reaches the Lambda only when `PUBLIC_ROUTES` in `packages/core` lists it. The authorizer refuses it otherwise. Each route has its own invoke permission, scoped to the API ARN and the route path.

Reading config: each package has one `config` module that reads and validates its inputs once with Zod (`loadApiConfig`, `loadWebConfig`). No other file reads `process.env`.

## 14. Tests

Runner: Vitest, Playwright for e2e, CDK `assertions` for infra. Vitest projects in `vitest.config.ts`: `unit` (node), `dom` (jsdom, for `apps/web/**` and `packages/ui/**` tests; FH-14 creates it), `integration`. Root `pnpm test` runs `unit`, `dom` and `test:tools`.

| Kind | Location | File name | Notes |
|---|---|---|---|
| Unit | next to subject | `<subject>.test.ts`, `<subject>.test.tsx` | no network, no AWS |
| Property | next to subject | `<subject>.property.test.ts` | `fast-check`; document convergence and recurrence |
| Integration | next to subject | `<subject>.integration.test.ts` | DynamoDB Local; run by `pnpm test:integration` |
| Isolation | `apps/api/src/isolation/` | `<resource>.isolation.test.ts` | cross-household access for every route, channel and snapshot item. Every route has an entry in `ROUTE_CASES` (`apps/api/src/isolation/route-cases.ts`, FH-33), and a registry test fails for a route that has none. Cross-household queries are allow-listed there (section 7) |
| Infra | `infra/test/` | `<name>-stack.test.ts` | budget exists, log retention, no NAT, web bucket blocks public access, no IAM `*` action, table definition matches `tableDefinition` (drift test) |
| E2E | `e2e/tests/` | `<feature>.spec.ts` | Playwright projects `desktop` (1280x800, Chromium), `phone` (390x844, WebKit), `tablet-landscape` (1180x820, WebKit). A file named `*-offline.spec.ts` runs on `desktop` only |
| E2E fixtures | `e2e/fixtures/` | `<name>.ts` | named for what they set up (`signed-in-household.ts`) |
| Screenshot baselines | `e2e/screenshots/<spec>/` | `<name>-<project>.png` | created in the CI container |
| UI drafts | `docs/ui-drafts/<change>/` | `<screen>-desktop.png`, `<screen>-phone.png`, `<screen>-tablet-landscape.png` | approved by the repository owner before build |
| Manual test cases | `docs/testing/manual/` | `<story-id>-<slug>.md` (example `F4-tablet-setup.md`); template `0000-template.md` | device checklists (iPad, Android tablet, iPhone, Android phone). Run evidence goes to `docs/testing/runs/` |
| Test builders | `packages/core/src/testing/` | `build-<type>.ts`, exports `build<Type>` | public via `@family-hub/core/testing` |
| Provider fixtures | `packages/connectors/src/google/fixtures/` | `<scenario>.json` | recorded responses; no live Google in CI |

- Test names state the rule: `it('keeps 8:00 across a daylight saving change')`. `describe` is the subject's export name.
- Tests do not read the real clock; they pass a fixed `Clock`.
- A test file that touches AWS or the network is an integration test and must say so in its name.
- CI workflows: `ci` in `.github/workflows/ci.yml`; `deploy` listens to `workflows: [ci]`, event `push`, branch `main`; `cdk-diff` runs on pull requests; `ui-drafts` is the UI draft gate.

## 15. Naming of runtime resources (quick reference)

| Thing | Name |
|---|---|
| DynamoDB table | `family-hub-dev-main` |
| GSIs | `gsi1`, `gsi2` |
| S3 buckets | `family-hub-dev-documents-<account>`, `family-hub-dev-exports-<account>`. The web bucket name is CDK-generated (output `WebBucketName`) |
| Cognito pool, domain prefix, client | `family-hub-dev`, `family-hub-dev`, `web` |
| AppSync Events API, namespace | `family-hub-dev-events`, `household` |
| HTTP API | `family-hub-dev-api` |
| Lambdas | `family-hub-dev-api`, `-dispatcher`, `-worker`, `-reminder-dispatcher`, `-reminder-sender`, `-reminder-topup`, `-audit`, `-purge` (R2), `-export-nightly`, `-realtime-authorizer` |
| Queues | `family-hub-dev-jobs`, `family-hub-dev-jobs-dlq`, `family-hub-dev-reminder-send`, `family-hub-dev-reminder-send-dlq` |
| Job types on `jobs` | `sync.calendar`, `google.channel.renew`, `doc.compact`. `JobMessageSchema` is in `packages/core/src/jobs/job-message.ts`. `sync.calendar` has optional `reason: 'hub_change' \| 'webhook' \| 'schedule'`, `eventId` and `attempt` (integer, default 1) (FH-82). `google.channel.renew` has `householdId`, `connectionId`, `remoteCalendarId` (FH-83) |
| Schedules | `family-hub-dev-dispatch-5min`, `family-hub-dev-reminder-1min`, `family-hub-dev-reminder-topup-daily`, `family-hub-dev-purge-daily` (R2), `family-hub-dev-export-daily` |
| SNS topic | `family-hub-dev-alarms` |
| Alarms | `family-hub-dev-lambda-errors`, `family-hub-dev-lambda-throttles`, `family-hub-dev-api-5xx`, `family-hub-dev-queue-depth`, `family-hub-dev-api-error-logs` |
| IAM roles (GitHub OIDC) | `family-hub-dev-github-deploy`, `family-hub-dev-github-diff` |
| Secrets Manager | `family-hub-dev/google-client-secret` |
| Browser storage | `localStorage` keys `family-hub.device`, `family-hub.tipsSeen`; IndexedDB database `family-hub` |
| Budget | `family-hub-dev-monthly` |
| Service worker | `/sw.js`; web app manifest `/manifest.webmanifest` |
| Cache rules | `index.html`, `sw.js`, `config.json`: `no-cache`. Hashed assets: 1 year immutable |

## 16. Language (i18n)

DECIDED: English (`en-AU`) only for the MVP. No i18n library.
- All user-visible text lives in one module: `packages/core/src/messages/en.ts`, a nested `as const` object (`messages.errors.FORBIDDEN`, `messages.tablet.offlineBanner`).
- Components read text through `t('<dotted.key>')` from `packages/core/src/messages/translate.ts`. A string literal visible to a user inside `apps/web` or `packages/ui` fails lint (`no-restricted-syntax` rule configured in the lint issue), except test files.
- Every `ErrorCode` has `messages.errors.<code>`, including `NETWORK`. A test asserts it.
- `packages/core/src/messages/en.ts` and `translate.ts` are created by FH-130; every issue that adds keys edits those two files.
- Keys added by this file: `messages.errors.NETWORK`, `messages.lists.groceryPresetTitle` = "Groceries", `messages.events.changedByGoogle` = "Google" (FH-84), and `messages.reminders.*`: `pickPerson` = "Choose at least one person.", `allDayOffsets` = "All-day events can only alert on the day or 1 day before.", `pastSingle` = "This time has passed. No alert will be sent.", `pastRepeat` = "The first alert time has passed. Later repeats will still alert.", and the `body` entries of FH-71.
- Dates and times format with `Intl.DateTimeFormat('en-AU', ...)` through helpers in `core`; no hand-built date strings.
- Adding a second language later means a second messages file and a `t` that picks by locale; keys do not change.

## 17. Still open (use the recommendation)

| # | Item | Recommendation |
|---|---|---|
| 1 | Admin confirmation on the tablet (section 5) | DECIDED: admin PIN or password, 5-minute token |
| 2 | Calendar archive document | None in the MVP |
| 3 | Event `notes` as `Y.Text` | Plain string in the MVP |
| 4 | Budget kill-switch Lambda | Skip; alerts only |
| 5 | Lambda runtime and sizes | DECIDED: `nodejs26.x`, `arm64`, 1,769 MB for `worker` and `projector`, 512 MB for `api` and `audit`, 256 MB for the rest |
| 6 | Loro instead of Yjs | DECIDED: Yjs (#30, `docs/spikes/FH-26-compare-yjs-loro-scripted-clients.md`). The `SharedDocument` interface keeps a later change to one package |
| 7 | Custom domain | None; every URL here uses the default CloudFront origin |
| 8 | Document storage | DECIDED: append log, ID index, `SNAP#` chunks, own compaction Lambda (`docs/adr/0017-document-append-log.md`) |

## Changes since v1

- Section 6 and 13: `RuntimeConfig.signInProviders` and `SignInProvider` (U1 sign-in provider list, empty at MVP).
- Node 22 -> 26 (`nodejs26.x`, `engines >=26 <27`). `vitest.workspace.ts` -> `vitest.config.ts`, projects `unit`, `dom`, `integration`. `.mjs` tools tested with `node --test`.
- Docs: `docs/test-cases/` -> `docs/testing/manual/` plus `docs/testing/runs/`; added `docs/spikes/`.
- Playwright sizes: `desktop` 1280x800, `phone` 390x844, `tablet-landscape` 1180x820; `*-offline.spec.ts` runs on `desktop` only.
- Section 2.1 constants added (tablet, PIN and pairing, lists, reminders, household, event limits, Google sync, two-way, documents). `REMINDER_LOOKAHEAD_HOURS = 48` replaced by `REMINDER_HORIZON_DAYS = 56`.
- Section 3: stack order changed (`Web` is 2, no dependency); `FamilyHub-Dev-GithubOidc` added; spike stacks; `reminder-topup` Lambda and `reminder-topup-daily` schedule; SNS topic `family-hub-dev-alarms`; Google client secret in Secrets Manager; spike SSM path; outputs `RealtimeHttpHost`, `RealtimeRealtimeHost`, `WebBucketName`, `DeployRoleArn`, `DiffRoleArn`; VAPID subject is the CloudFront URL; Lambda runtime DECIDED.
- Section 4: token hashing drops `fhd_`; `googleEventIdFor`; colour is a free member colour (section 4.2). New 4.1 UI tokens and tiers (from `design/tokens.css`).
- Section 5: PIN confirmation DECIDED; screen device unpairs itself with `X-Admin-Confirmation`; device token in `localStorage`, ADR owner FH-55.
- Section 6: `Invite`, `EventOccurrence`, `Connector`, `RemoteCalendar`, `ConnectionRef`, `PullRequest`, `PullResult`, `RemoteCalendarListResponse`, `SyncStatusResponse`; sync status values; `disconnected`; quiet-hours validity.
- Section 7: login lock, rate limit, join rate limit, household index marker (`HOUSEHOLDS`), cleanup invite partitions (`CLEANUP#<hhId>`), `custom:inviteId`, Cognito actions, `claimantSub`, PIN fields, `REMTOPUP#` on `RECUR#`, `baseAt`, `fhEventId`, key builder names, cross-household queries, projectors in the append transaction (replaced, see below), drift test.
- Section 8: midnight refresh at 00:00 `homeTz` with 0 to 60 s delay; `entity.changed` for lists; `useSyncStatus`, `usePresence`; authorizer modes.
- Sections 7 to 9 (spikes #32, #33): channel segment `hh-<ULID>`, publish limit 240 KB and `failed` list, revocation does not close open sockets; append-log storage with `YR#` index and `SNAP#` chunks replaces the S3 snapshot and the whole-document append; compaction on its own Lambda; 4,000-event estimate.
- Section 9: `SharedDocument` parameter shapes, `DocumentProjector`, `AppendUpdateResponse`, tombstones never purged, daily copy tag `retention=daily`, FH-155, `sync.calendar` run order, `expandRecurrence` and `UNTIL`.
- Section 10: `GET /api/sync-status`; `DELETE /api/connections/{id}` query; Google start and callback errors; list creation rules; invite and member rules (`INVITE_USED` becomes 409 in `packages/core/src/errors/error-code.ts` and its test, and `INVITE_KIND` and `INVITE_CONFLICT` are added there and in `messages/en.ts`, all in the #148 build); `pin` on the profile route; device route owners; docs routes; notification-settings validation; new web routes; stage-throttle 429.
- Section 11: `NETWORK`, `CONNECTION_SCOPES_MISSING`; document error texts; validation issue names.
- Sections 13 to 16: `FH_GOOGLE_CLIENT_SECRET_NAME`, `FH_SOAK_*`, CI workflow names, `ROUTE_CASES`, resource names, job message fields, message keys and `en.ts` owner (FH-130).
- Section 17: rows 1 and 5 DECIDED. `purge` Lambda is R2.
