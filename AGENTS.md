# Agent guide

family-hub is a family planner (calendar and lists) as a PWA, in a pnpm TypeScript monorepo on AWS CDK.
Rules live only in docs/steering/. Index: docs/steering/README.md. Never copy rules here.

Read and follow every file below before any work.

- `docs/steering/agent-workflow.md`
- `docs/steering/architecture.md`
- `docs/steering/code-quality.md`
- `docs/steering/git-and-prs.md`
- `docs/steering/project-context.md`
- `docs/steering/security.md`
- `docs/steering/testing.md`

Open these when the task matches.

- `docs/steering/accessibility-performance.md`: WCAG 2.2 AA rules and performance budgets. Open when editing `apps/web/**, packages/ui/**, e2e/**`.
- `docs/steering/aws-cdk.md`: AWS account rules and CDK safety. Open when editing `infra/**`.
- `docs/steering/dependencies.md`: Adding, pinning and auditing dependencies. Open when editing `**/package.json`.
- `docs/steering/errors-and-logging.md`: Typed errors, structured logging, no secrets or personal data in logs. Open when editing `apps/**/*.ts, apps/**/*.tsx, packages/**/*.ts, packages/**/*.tsx`.
- `docs/steering/typescript.md`: TypeScript compiler, types, time, async. Open when editing `**/*.ts, **/*.tsx`.
- `docs/steering/ui-ai-slop-checklist.md`: AI slop signals versus human-crafted signals. Open when editing `apps/web/**/*.tsx, apps/web/**/*.css, packages/ui/**/*.tsx, packages/ui/**/*.css`.
- `docs/steering/ui-copy.md`: Rules for UI text: labels, empty states, errors, confirmations. Open when editing `apps/web/**/*.tsx, apps/web/**/*.css, packages/ui/**/*.tsx, packages/ui/**/*.css`.
- `docs/steering/ui-ux.md`: Screenshot gate, layout, type, touch, colour, motion, states. Open when editing `apps/web/**, packages/ui/**, e2e/**`.
- `docs/steering/issue-writing.md`: Writing stories, tech tickets and bugs. Open when the task needs it.
- `docs/steering/manual-testing.md`: Writing and running manual test cases. Open when the task needs it.
