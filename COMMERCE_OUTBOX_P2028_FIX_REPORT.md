# Commerce Outbox P2028 Fix Report

## Root cause

The reported P2028 is raised at `transaction_start`, before the outbox transaction callback runs. That means Prisma could not acquire an interactive transaction within its default `maxWait` (2 seconds). The outbox claim did not need an interactive transaction: it selected a candidate, conditionally updated it, and fetched it in three short database calls inside one. This unnecessarily required an interactive transaction connection during pool contention.

The exact competing workload at the time of the recurring errors could not be recovered. During this investigation, the demo database had no active or idle-in-transaction sessions, lock waits, or outbox rows; two API-host sessions were idle. These are point-in-time observations and do not rule out brief connection-pool contention when the errors occurred. No evidence implicated a long-running query, a PostgreSQL lock, or overlapping polls within one `CommerceService` instance.

## Runtime and database evidence

- The API health route and read-only catalogue route responded on port 4001. The catalogue product ID and name matched the record in `hrm_demo_subscriptions`, and `pg_stat_activity` showed two idle sessions from the API host on that database.
- An initial guarded launch found port 4001 occupied, and process inspection could not identify that listener. Later, port 4001 refused connections. After confirming no HTTP listener remained, the guarded launcher started successfully on `127.0.0.1:4001`, printed that it was using `hrm_demo_subscriptions`, and remained active during the all-account HTTP verification and API checks. This running process uses the patched source.
- Read-only database checks confirmed `max_connections=100`, zero outbox rows, no active/idle-in-transaction sessions or wait events at the snapshot, and these indexes: primary key, `(status, nextAttemptAt)`, and order/event indexes.
- `EXPLAIN` parsed the new claim statement and selected `CommerceOutbox_status_nextAttemptAt_idx`; no outbox row was modified during diagnostics.
- The root `.env`, `hrm_dev`, and production were not accessed or changed.

## Fix

The poller now claims one eligible outbox row in a single PostgreSQL statement using a materialized candidate CTE, `FOR UPDATE SKIP LOCKED`, and an atomic update that sets `PROCESSING`, records `lockedAt`, increments `attempts`, and returns the claimed ID. Separate API workers therefore skip rows locked by another claim and cannot claim the same row. Provisioning, email delivery, completion, and retry behavior remain outside the claim statement as before. The existing stale-lock recovery remains in place for a worker that stops after claiming.

This removes the interactive-transaction startup wait from the polling claim path and shortens its database work. It does not eliminate general Prisma pool contention for other API requests; the available snapshot did not identify the workload that occupied connections during the reported failures.

## Files changed

- `apps/api/src/commerce/commerce.service.ts`: replaced the interactive claim transaction with the atomic row-locking statement.
- `apps/api/src/commerce/commerce.service.spec.ts`: updated poller mocks and added checks for single-statement claiming, `SKIP LOCKED`, retry/recovery behavior, and same-instance overlap prevention.

## Verification

- Commerce service spec: **41 passed**.
- API typecheck: **passed**.
- API build: **passed**.
- Read-only `EXPLAIN` on the guarded demo database: **passed**, using the existing status/next-attempt index; outbox count remained zero.
- The guarded API is now active on `127.0.0.1:4001` with the patched claim path and `hrm_demo_subscriptions`. It remained available through the nine-account HTTP login run and API checks. No poll-failure log was emitted during that observation window.

## Remaining limitations

- No load test reproduced the transient pool contention, and the sessions were sampled after the reported failure rather than during it.
- A true multi-process claim race test was not run against the live database: inserting a test event into the shared outbox could be consumed by the already-running worker. The unit test verifies that the generated SQL uses `FOR UPDATE SKIP LOCKED`; the database `EXPLAIN` verified the statement parses and plans correctly.
- The original competing workload was not captured during a P2028 event, and no sustained high-concurrency load test was run. The claim change removes the outbox worker's interactive-transaction `maxWait` path, but the investigation cannot attribute historical pool contention to a specific API workload.
