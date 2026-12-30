# Continuous integration

Workflow: `.github/workflows/ci.yml`, named `ci`. It runs on every pull request and on every push to `main`.

| Job name | Command | Added by | Status |
|---|---|---|---|
| `lint` | `pnpm lint` | #8 | live |
| `typecheck` | `pnpm typecheck` | #8 | live |
| `unit` | `pnpm test` | #8 | live |
| `integration` | `pnpm test:integration` | #8 | live |
| `e2e` | `pnpm e2e` | #8 | live |
| `build` | `pnpm build` | #8 | live |
| `no-comment` | `pnpm check:no-comments` | #9 | live |
| `depcruise` | none yet | #10 | planned |
| `secrets` | `pnpm test:secrets` and gitleaks scan | #11 | live |
| `audit` | none yet | #12 | planned |
| `coverage` | none yet | #13 | planned |
| `signed-commits` | none yet | #14 | planned |
| `lighthouse` | none yet | #24 | planned |
| `axe` | none yet | #22 | planned |

Each later issue adds its job to `ci.yml` and changes its row to `live`.

The job names are the required checks the repository owner reads on a pull request.
