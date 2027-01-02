# Migrate stored roles

Member items store a role. The roles `adult` and `child` are now `admin` and `member`, and `guest` no longer exists. `tools/migrate-roles.mjs` rewrites the stored values.

## Order

1. Deploy the release that reads both the old and the new values. It treats a stored `adult` as `admin` and a stored `child` as `member`, and writes only the new values.
2. Run the migration, dry run first.
3. Confirm the migration ran on every stage, then deploy the release that reads only the new values (#299). Any other stored value answers 403 `FORBIDDEN` with no permissions and logs the member id only. Do not deploy it to a stage before that stage has migrated: a member still stored as `adult` or `child` loses access.

## Run

1. Sign in to the dev account with the operator profile.
2. Read the table name and region from the stack outputs of `FamilyHub-Dev-Data` and the stage config.
3. Dry run from the repository root:

```sh
FH_TABLE_NAME=<table> FH_REGION=<region> node tools/migrate-roles.mjs
```

4. Check the counts. Confirm point-in-time recovery is on for the table and note the restore time, which is the moment before the run:

```sh
aws dynamodb describe-continuous-backups --table-name <table> --region <region> \
  --query 'ContinuousBackupsDescription.PointInTimeRecoveryDescription'
```

   `PointInTimeRecoveryStatus` must read `ENABLED`. Do not apply when it does not. Record `LatestRestorableDateTime` and the time you start the run.

5. Apply:

```sh
FH_TABLE_NAME=<table> FH_REGION=<region> node tools/migrate-roles.mjs --apply
```

## Rules

- The dry run prints the number of `adult -> admin` and `child -> member` rewrites and writes nothing.
- The run stops with exit code 1 and writes nothing when a `guest` row or another unknown role exists, or when a household would have no active admin. The output names the household and member ids.
- Each write is conditional on the stored value, so a second run finds nothing to change.
- Set `FH_DYNAMODB_ENDPOINT` to run against DynamoDB Local.

## Run record

Add one row per stage when the migration has been applied there. The release that reads only the new values (#299) deploys to a stage only after that stage has a `migrated` row.

| Stage | Date | Operator | Result |
|---|---|---|---|
| dev | | | |
