# family-hub

Shared family planner for a tablet in the living area: a calendar and lists. Edited mostly from phones. A PWA first, on AWS.

Private project. No real family data in this repository. See `SECURITY.md`.

## Status

Planning and scaffolding. The app, tooling and CI are not in place yet. Work is tracked in GitHub issues and milestones.

## Steering

AI agents follow the rules in `docs/steering/`. That folder is the single source of truth. Each agent tool (Claude Code, Kiro, Cursor, Copilot, Windsurf and others) has a thin pointer file that lists those rules and holds none of its own. To change a rule, edit `docs/steering/`, never a pointer. Check pointers:

```
node tools/check-steering-pointers.mjs
```

## Docs

Everything lives in `docs/`. The index is `docs/README.md`.

| Path | Holds |
|---|---|
| `docs/steering/` | Agent rules |
| `docs/adr/` | Decision records |
| `docs/testing/` | Manual test cases and run evidence |
| `docs/operations/` | Runbooks |

## Contributing

1. Pick a ready issue. Use the issue forms for new ones.
2. Branch from the latest `main`: `<type>/<issue-id>-<short-slug>`.
3. Write the test first and see it fail. Then make it pass.
4. Commit signed, with a Conventional Commit message.
5. Open a small PR with the template. Link the issue.
6. A session other than the author reviews it. The repository owner approves UI drafts before UI is built.
7. Squash merge. The branch is deleted on merge.

Full rules: `docs/steering/git-and-prs.md` and `docs/steering/agent-workflow.md`.

Node version: see `.nvmrc`. Package manager: install pnpm with `npm install -g pnpm@12.31.0`, then run `pnpm install`.
