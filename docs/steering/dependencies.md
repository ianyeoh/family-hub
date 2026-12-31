---
mode: match
globs: ["**/package.json"]
description: Adding, pinning and auditing dependencies
---

# Dependencies

- Prefer the platform and the standard library. Do not add a package for a few lines.
- A new dependency needs, in the PR: what it replaces, weekly downloads, last release date, licence, and install size. Licence must be MIT, Apache-2.0, BSD or ISC. A dev dependency that never ships to users may also be MPL-2.0; its files are used unmodified. Open source only.
- Pin exact versions. No `^` or `~`. Commit `pnpm-lock.yaml`. Install with `--frozen-lockfile` in CI.
- Add to the one package that uses it. Shared dev tools go in the root.
- Runtime packages in Lambdas are bundled and tree-shaken. Check bundle size after adding.
- `pnpm audit --prod` runs in CI. A high or critical finding blocks merge. A fix, an override with an issue, or removal are the only options.
- Renovate or Dependabot opens updates weekly, grouped. Each update runs the full test suite.
- Remove a dependency in the same PR that stops using it.
- Do not add a second library for a job one already does.
