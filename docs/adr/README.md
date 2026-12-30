# Architecture decision records

A decision in `docs/steering/project-context.md` changes, or a rule exception is granted, only through an ADR that the repository owner approves.

## How to write one

1. Copy `0000-template.md` to `NNNN-kebab-title.md`. Use the next free four-digit number.
2. Fill every section. Set Status to `proposed`.
3. The repository owner sets `accepted` by approving the pull request.
4. A replaced ADR gets `superseded by NNNN`. It is never deleted.

ADRs are English, short, and link the issue that raised them.

## When an ADR is required

| Trigger | Source |
|---|---|
| Change to a fixed decision in project context | `project-context.md` |
| New top-level folder or package | `architecture.md` |
| `*` IAM action or resource | `security.md`, `aws-cdk.md` |
| `cdk-nag` suppression | `aws-cdk.md` |
| Raise of a performance budget | `accessibility-performance.md` |
| Token kept in `localStorage` | `security.md` |
| A workaround or decision that would otherwise need a code comment | `code-quality.md` |

## Index

| Number | Title | Status | Date |
|---|---|---|---|
| [0001](0001-add-api-client-package.md) | Add an api-client package | proposed | 2026-12-30 |
| [0002](0002-cdk-nag-suppressions-web.md) | cdk-nag suppressions for the web stack | proposed | 2026-12-30 |
