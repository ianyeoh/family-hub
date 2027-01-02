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
| [0003](0003-web-app-first.md) | Build a web app first, native later | accepted | 2026-12-30 |
| [0004](0004-react-vite-shadcn.md) | Use React, Vite and shadcn/ui for the front end | accepted | 2026-12-30 |
| [0005](0005-lambda-hono-http-api.md) | Run the API on Lambda with Hono behind an HTTP API | accepted | 2026-12-30 |
| [0006](0006-s3-cloudfront-default-url.md) | Host the web app on S3 and CloudFront at the default URL | accepted | 2026-12-30 |
| [0007](0007-ssm-parameter-store-secrets.md) | Keep secrets in SSM Parameter Store | proposed | 2026-12-30 |
| [0008](0008-dynamodb-single-table.md) | Store data in one DynamoDB table | accepted | 2026-12-30 |
| [0009](0009-appsync-events-realtime.md) | Push live updates over AppSync Events | accepted | 2026-12-30 |
| [0010](0010-scheduler-sqs-sync-jobs.md) | Run sync jobs from a scheduler, a queue and workers | proposed | 2026-12-30 |
| [0011](0011-cognito-sign-in.md) | Sign in with Cognito and Google | accepted | 2026-12-30 |
| [0012](0012-crdt-shared-documents.md) | Merge shared documents with an open-source CRDT | accepted | 2026-12-30 |
| [0013](0013-calendar-read-only-offline.md) | Keep the calendar read-only offline and lists writable | accepted | 2026-12-30 |
| [0014](0014-github-oidc-dev-only-deploys.md) | Deploy to dev from GitHub through OIDC | proposed | 2026-12-30 |
| [0015](0015-aws-dev-account-and-budget.md) | Use a shared AWS dev account with a $10 monthly cap | accepted, budget filter superseded by 0019 | 2026-12-30 |
| [0016](0016-infra-template-snapshots.md) | Snapshot the synthesized CloudFormation templates | proposed | 2026-12-31 |
| [0017](0017-document-append-log.md) | Store shared documents as an append log with an ID index | proposed, ownership rule superseded by 0029 | 2026-12-31 |
| [0018](0018-cdk-nag-suppressions-data.md) | cdk-nag suppression for the data stack | proposed | 2026-12-31 |
| [0019](0019-budget-filters-by-service.md) | Filter the dev budget by service | accepted | 2026-12-31 |
| [0020](0020-cdk-nag-suppressions-auth.md) | cdk-nag suppressions for the auth stack | proposed | 2026-12-31 |
| [0021](0021-cdk-nag-suppressions-api.md) | cdk-nag suppressions for the api and web stacks | proposed | 2026-12-31 |
| [0023](0023-keep-refresh-token-in-local-storage.md) | Keep the refresh token in local storage | proposed | 2026-12-31 |
| [0025](0025-cdk-nag-suppression-alarm-topic.md) | cdk-nag suppression for the alarm topic | proposed | 2026-12-31 |
| [0026](0026-cdk-nag-suppression-projector-stream.md) | cdk-nag suppression for the projector stream source | proposed | 2027-01-01 |
| [0027](0027-calendar-credentials-in-ssm.md) | Calendar credentials live in SSM Parameter Store | proposed | 2027-01-01 |
| [0028](0028-calendar-follows-apple-calendar.md) | Calendar follows Apple Calendar | accepted | 2027-01-02 |
| [0029](0029-two-roles.md) | Two roles: admin and member | accepted | 2027-01-02 |
| [0031](0031-mcp-transport-and-edit-path.md) | MCP transport and server-side edit path | proposed | 2027-01-02 |
| [0032](0032-link-federated-sign-in-by-verified-email.md) | Link a federated sign-in to an existing login by verified email | proposed | 2027-01-02 |
