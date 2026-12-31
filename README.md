# family-hub

Shared family planner: a calendar and lists, shown on a wall tablet and edited from phones.
A PWA first, in a pnpm TypeScript monorepo on AWS CDK.
Private project. No real family data in this repository. See `SECURITY.md`.
Rules for agents and contributors live in `docs/steering/`. The documentation index is `docs/README.md`.
Decisions are recorded in `docs/adr/`.

## Run

Node version is in `.nvmrc`. Install pnpm with `npm install -g pnpm@12.31.0`.

```
pnpm install
pnpm --filter @family-hub/web dev
pnpm test
pnpm e2e
```

`pnpm e2e:install` installs the Playwright browsers once.

## Deploy and tear down

- Deploy: `docs/operations/deploy.md`
- Tear down: `docs/operations/teardown.md`

## Contributing

Branch from the latest `main`, write the test first, open a small pull request. Full rules: `docs/steering/git-and-prs.md`.
