# family-hub

A shared family calendar and lists, for the wall tablet and for phones.

Everyone in a household sees the same events and lists. The tablet shows them full screen. Phones use the same app in the browser. Offline, the calendar will be read-only and lists will stay editable. This is planned, not built yet.

## Status

Early development. There is no production release yet.

Working today:

- Sign-in with a username and password, invites, and household setup.
- The API for shared documents, with realtime updates.
- The web app shell with theming, and the sign-in, home, settings and error screens.
- CDK stacks for a dev stage on AWS.

Not built yet: the calendar and list screens, offline list editing, calendar sync and reminders. Their designs are in [`docs/design/screens/`](docs/design/screens/).

## Quick start

You need the Node version in [`.nvmrc`](.nvmrc) and pnpm 12.31.0.

```
npm install -g pnpm@12.31.0
pnpm install --frozen-lockfile
pnpm --filter @family-hub/web dev
```

The app opens at <http://localhost:5173> with no `.env`. Without a backend, the app shell and screens load, but sign-in and API calls fail. A full run needs `FH_DEV_API_URL` (a running API) and, for a local API, `FH_DYNAMODB_ENDPOINT`, both listed in [`.env.example`](.env.example).

## Development

Run the same checks CI runs:

```
pnpm lint
pnpm typecheck
pnpm test
pnpm build
```

More checks:

- `pnpm test:integration` needs [DynamoDB Local](https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/DynamoDBLocal.html) on port 8000.
- `pnpm e2e` runs the Playwright tests. Run `pnpm e2e:install` once first.
- `pnpm depcruise`, `pnpm check:steering`, `pnpm check:no-comments` and `pnpm test:coverage` cover package rules, docs pointers, code comments and coverage.

All jobs and commands are listed in [`docs/operations/ci.md`](docs/operations/ci.md).

## Project layout

| Path | Holds |
|---|---|
| `apps/web` | Web app (React, Vite, PWA) |
| `apps/api` | API and Lambda handlers |
| `packages/` | Shared code: `core`, `db`, `api-client`, `connectors`, `ui` |
| `infra` | AWS CDK app |
| `e2e` | Playwright tests |
| `tools` | Repository checks run by CI |
| `docs` | Documentation. Start at [`docs/README.md`](docs/README.md) |

## Contributing

Work on a branch and open a pull request. `main` is protected: every CI check must pass, commits must be signed, and the branch must be up to date. See [`docs/operations/commit-signing.md`](docs/operations/commit-signing.md) to set up signing.

Write the test first and keep pull requests small. The full rules are in [`docs/steering/`](docs/steering/). AI coding agents start at [`AGENTS.md`](AGENTS.md).

## Deploying

Deploys are manual for now. See [`docs/operations/deploy.md`](docs/operations/deploy.md).

## Security

Report a vulnerability through [private vulnerability reporting](https://github.com/ianyeoh/family-hub/security/advisories/new), not a public issue. Details are in [`SECURITY.md`](SECURITY.md). Do not commit secrets or real family data.

## License

All rights reserved. No license is granted.
