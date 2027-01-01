# Restore drill

Point-in-time recovery counts as a backup only after a restore has been shown to work. The drill restores `family-hub-dev-main` into a temporary table, compares item counts, and deletes the copy.

## When to run

- Before the first real use of the table.
- Every 90 days after that.

## Command

```sh
AWS_PROFILE=<admin-profile> pnpm --filter @family-hub/infra restore-drill
```

The profile must resolve to the dev account. The script checks the account before any DynamoDB call and uses region `us-east-1`. `--table <name>` selects another source table.

Output on success:

```text
source=<n> restored=<n> seconds=<n>
```

The script exits 1 when the two counts differ.

## Rules

- No writes to `family-hub-dev-main` during the run. The counts must match.
- The script only deletes tables named `family-hub-dev-restore-drill-<yyyyMMddHHmm>`. It never restores over or deletes the source table.
- The copy is removed even when a step fails. After a run, confirm nothing is left:

```sh
aws dynamodb list-tables --region us-east-1 --query 'TableNames[?starts_with(@, `family-hub-dev-restore-drill-`)]'
```

The result must be `[]`.

## Failures

| Message | Meaning |
|---|---|
| Account does not match | The profile points at another account. Nothing was called. |
| Point-in-time recovery is not ENABLED | The table has no restorable history. Fix the data stack before anything else. |
| Restore call failed | The call may still have created a copy. Run the check above. |
| Counts differ | Writes happened during the run, or the restore is incomplete. Treat the backup as unproven and run again with no writers. |
| cleanup of <table> failed | The message names the copy and the original error. A copy may remain. Delete it by hand and re-run the check above. |

## Results

| Date | Source count | Restored count | Restore seconds | Run by |
|---|---|---|---|---|
| 2026-12-31 | 1 (test item) | 1 | 274 | automated run |
