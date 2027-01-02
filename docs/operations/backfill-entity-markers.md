# Backfill entity markers

Creates made through the marker path check an `ENT#<docId>#<entityId>` item instead of loading the document (#256). Events and list items created before the switch have no marker, so a create over one of their ids would be accepted and overwrite the live entry. `apps/api/scripts/backfill-entity-markers.ts` writes the missing markers.

## Order

1. Run the tool, dry run first.
2. Verify the count.
3. Deploy the release that passes `existence: 'marker'`.

A stage with no documents needs no run. Until the deploy, the old path keeps loading the document, so the tool is safe to run at any time before it.

## What it does

- Scans the table for every household document (`DOC#` items), reads each one through its latest update and collects every event id (calendar document) or list item id (list documents), deleted entries included.
- Writes one marker per id that has none. The write is conditional on the marker not existing, so a marker that exists is never replaced and a race with a create loses nothing.
- Does not write unless `--apply` is given. The default is a dry run that lists the ids it would write. A dry run still reads the real table (scan, query and batch get), so it touches the account: check the account first.
- Reads the existing markers in batches of 100 and retries keys the table returns unprocessed, at most 6 attempts with a growing pause. It then stops with a store error. A failed write other than an existing marker also stops the run; run it again.
- Writes one marker at a time and loads each document whole. Not measured: expect a run to slow down past about 10,000 entities in one household, and check the progress of a long run by running the dry run again.

## Run

1. Sign in to the target account with the operator profile and check the account against `docs/operations/palisade.md`.
2. Read the table name and region from the stack outputs of the data stack and the stage config.
3. Dry run from the repository root:

```sh
FH_TABLE_NAME=<table> FH_REGION=<region> pnpm backfill:markers
```

   `AWS_REGION` is used when `FH_REGION` is not set. The output lists `would write <household> <document>: <ids>` per document, then the totals `documents`, `entities`, `existing`, `missing` and `written`, and ends with `mode: dry run`. `written` is 0.

4. Confirm point-in-time recovery is on for the table, as in `docs/operations/migrate-roles.md`.
5. Apply:

```sh
FH_TABLE_NAME=<table> FH_REGION=<region> pnpm backfill:markers --apply
```

6. Verify. Run the dry run again. `missing` and `written` must both read 0, and `existing` must equal `entities`.
7. Deploy.

## Rules

- A second run writes nothing and reports `missing: 0`.
- Entities created after the run through the old path have no marker. Run the tool again right before the deploy that switches the path, then deploy.
- Set `FH_DYNAMODB_ENDPOINT` to run against DynamoDB Local.
- Markers carry no `ttl`, so a deleted id stays refused.
