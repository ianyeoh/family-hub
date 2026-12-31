# Deploy

The dev stage runs in `us-east-1`. Prod does not exist yet. The `prod` stage fails at synth until an account id and a cap are configured.

## Pipeline

Planned, added by #26. None of the workflows or roles below exist yet. The pipeline will hold no AWS keys. It will assume an AWS role through GitHub OIDC.

| Workflow | State | Trigger | What it does |
|---|---|---|---|
| `ci` | exists | Pull request and push to `main` | Lint, typecheck, tests, build. See `ci.md` |
| `cdk-diff` | planned | Pull request | Assumes the read-only role `family-hub-dev-github-diff`, runs `pnpm cdk:diff` and writes the result to the job summary |
| `deploy` | planned | `ci` completes on a push to `main` | Assumes `family-hub-dev-github-deploy` in the `dev` environment and runs `cdk deploy` for the stacks it lists, then checks that the web origin answers |

- A merge to `main` deploys only when `ci` succeeds.
- Planned: the role ARNs are the repository variables `AWS_DEPLOY_ROLE_ARN` and `AWS_DIFF_ROLE_ARN`. They will be the stack outputs `DeployRoleArn` and `DiffRoleArn`.
- The pipeline will never deploy `FamilyHub-dev-GithubOidc` or `FamilyHub-dev-Budget`. An administrator deploys those by hand.
- No stack is created per pull request.

## Preview the changes

```
AWS_PROFILE=<admin-profile> pnpm cdk:diff
```

`pnpm cdk:diff` runs `cdk diff -c stage=dev` in `infra/`. It reads the deployed stacks and changes nothing.

## Manual deploy

Before the first deploy of any stack, and before any deploy that replaces or deletes a resource, the repository owner reads the `cdk diff` output. Then:

```
aws sts get-caller-identity --profile <admin-profile>
AWS_PROFILE=<admin-profile> pnpm --filter @family-hub/infra exec cdk deploy <stack> -c stage=dev
```

- The account id from the first command must match the dev account in `infra/config/stages.ts`.
- `<admin-profile>` is an AWS profile with administrator access to the dev account. The repository owner supplies it.
- `<stack>` is a full stack name, for example `FamilyHub-dev-Budget`. Deploy `FamilyHub-dev-Budget` before any other stack.
- Do not bootstrap again. The account already has the CDK bootstrap stack.

## Find the app URL

```
AWS_PROFILE=<admin-profile> aws cloudformation describe-stacks --stack-name FamilyHub-dev-Web --query "Stacks[0].Outputs" --output table
```

`WebOrigin` is the app URL. `WebBucketName` is the web bucket.
