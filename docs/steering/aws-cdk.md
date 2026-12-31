---
mode: match
globs: ["infra/**"]
description: AWS account rules and CDK safety
---

# AWS and CDK

## Account

- Dev stage: The shared AWS account `072583796945`, profile `<admin-profile>`, region `us-east-1`. The account also holds other projects' stacks.
- Touch only resources named `FamilyHub*` or tagged `project=family-hub`. Never edit or delete anything else, including `CDKToolkit`.
- Do not re-bootstrap. Reuse the existing bootstrap.
- The `Admin` role is for CDK deploy only. Reads are describe and list calls.
- Prod is a separate account, not yet configured. The `prod` stage throws at synth until the repository owner supplies an account id and a cap.

## Stacks

- One CDK app in `infra/`, one stack per concern: budget, data, auth, api, realtime, web.
- Stack names: `FamilyHub-<Stage>-<Name>` with Stage `Dev` or `Prod`. Physical names start `family-hub-<stage>-` only where a name is needed. Otherwise let CDK name it.
- Tags on the app: `project=family-hub`, `stage`, `managed-by=cdk`, `owner=dr-eggbot`, `repo=ianyeoh/family-hub`.
- Stateful stacks (data, auth) are separate from stateless ones.
- Account id is pinned per stage. The deploy script checks `aws sts get-caller-identity` against it and stops on mismatch.
- `FamilyHub-Dev-Budget` is deployed first. Cap is $10 per month, alerts at 50%, 80% and 100%.

## Cost

- Nothing that bills by the hour: no NAT gateway, WAF, Aurora, provisioned capacity.
- Log groups keep 30 days.
- A new AWS service or a change in expected cost needs the repository owner's yes.

## Safety

- Run `cdk diff` and show it to the repository owner before the first deploy of any stack, and before any deploy that replaces or deletes a resource.
- Stateful resources: `RemovalPolicy.RETAIN`, point-in-time recovery, deletion protection. DESTROY only on a throwaway sandbox stack.
- Infra assertion tests cover: budget stack exists, every log group has retention, no NAT gateway, the web bucket blocks public access, no IAM `*` action.
- Run `cdk-nag`. A suppression needs an ADR.
- Deploys from CI use the GitHub OIDC role. Pull requests get a read-only role and run `cdk diff` only. No per-PR stacks.
- Teardown is `cdk destroy 'FamilyHub-Dev-*'`. Retained data is listed in `docs/operations/teardown.md`.
