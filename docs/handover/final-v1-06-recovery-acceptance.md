# Agent 06 — isolated first-login and recovery acceptance (2026-11-29)

## Scope and evidence

Base: 6ae5e4ab28410d894e40527f0945ac9369a54b3c, PR #21. Baseline CI run 46148113311 tested merge d8eadd13b08e113f25060a3f2a1d0be017800084 (zero file differences). No production, live account, personal data, provider configuration, migration, deployment or application-source changes.

New independent receipt tests: Node 22.16.0, SQLite D1 adapter with synthetic subset schema, input validation stubbed at the already-validated boundary, mock provider. Actual source blobs profile-imports.ts 9fd4b6fc09199f87daaa276ea8e7c4cf9c465f93 and training-imports.ts b4b1201e9fa9f7ab748378373212052be272442c match local files exactly. New test blob 62d39a702f88efd5c281b21a6781320138a4989c: 5/5 PASS, no failures/skips. Covers concurrent imports, partial provider failure/retry, second invalid plan, atomic receipt-insert failure, on-disk backup checksum and integrity/foreign-key checks, restored ledger/receipt/data preservation and missing-receipt negative control. This is not a full migration/Worker/live backup certification.

Added fresh Worker fixture (scripts/qa/test-first-login-recovery.mjs) to existing test-worker.mjs stage; no duplicate workflow. Uses Miniflare ephemeral migrated D1, two synthetic identities, injected fake provider responses; tests actual first GET, late provider failure, concurrent retries, receipt restore, other-owner rejection and documented logout side effects. Full Worker runtime NOT RUN in this chat (private Git clone DNS unavailable; pinned dependencies absent); canonical CI must execute before acceptance. Preserve failing assertions.

## A. Local reproduction (zero hosted connections)

Use clean authorized checkout of the reviewed branch and confirm exact SHA. Node 24, pnpm 11.25.0:
    node --test tests/release-receipt-recovery.test.mjs
    pnpm install --frozen-lockfile
    pnpm exec tsc --noEmit --incremental false
    node --test tests/*.test.mjs
    node scripts/prepare-private-staging.mjs "$(git rev-parse HEAD)"
    node scripts/qa/test-first-login-recovery.mjs
    node scripts/qa/test-worker.mjs
    node scripts/qa/test-project-files.mjs

The dedicated Worker check is also invoked by test-worker.mjs; use standalone for diagnosis, not an extra permanent CI job. It creates and disposes its own local database; no actual provider URL, env credentials or live data should be supplied. Report exact SHA, runtime, outputs, pass/fail; no result based on syntax alone.

## B. Hard preflight: owner and hosting lead, before any real account session

1. Obtain explicit authorization for the exact project and proposed action. Recover the original Sites project; compare project ID to .openai/hosting.json. Record nonsecret identifiers for actual D1, R2, Supabase, previous deployment, current migration ledger and private access policy. Mark every resource as OWNER or DISPOSABLE. Do not infer actual bindings from logical DB/BUCKET names or connected ADP Fitness project name. No real accounts or stored personal rows are to be opened merely to identify resources.
2. Confirm hosting supports separate disposable databases, bucket and auth project without modifying owner bindings; verify normal two disposable confirmed identities and unrelated/signed-out denial, private HTTPS, direct-origin denial, exact APP_ORIGIN, provider callback configuration, publishable-key presence, no ADP_LOCAL_QA, scanner and notification configuration. Never record secrets/tokens or full personal IDs in Git/chat. If separation cannot be proven, stop before deployment or sign-in.
3. Inspect existing migration ledger against exact approved artifact migration list. Determine whether provider applies migrations automatically. Require reviewed, backward-compatible migration plan; no destructive changes or unauthorized migration. Prior artifact must be retained with SHA and schema compatibility confirmed.
4. Agree controlled snapshot boundary with owners and provider administrator: stop authorized write activity across stores or use provider-consistent recovery points and capture change watermark for each. If consistent point cannot be obtained, do not proceed. Do not stop production services or alter owner devices without explicit approval.

## C. Backup collection and custody (provider administrator only, separate explicit approval)

Use official provider export/backup/snapshot mechanisms on the verified resource. This runbook intentionally does not guess a project-specific export/restore CLI. Record the method and documented restore support in the manifest. Capture complete coverage, not only schema or row counts. All exports stay encrypted in owner-authorized storage; never upload dumps, tokens or user content to Git, CI artifacts or chat.

| Component | Required material | Verification |
| --- | --- | --- |
| D1 | schema, all records, actual provider migration ledger, profile/training/calendar receipts, recovery metadata and ownership keys | provider export/recovery-point ID, SHA-256 for exported file, timestamp, schema/migration version, table count manifest |
| Supabase | auth identity mapping and supported auth recovery, application records, schema, grants/RLS policies, import payloads/metadata and migration history | verified project ref, backup ID and restore capability, schema/policy fingerprints, counts; confirm auth IDs preserved or explicit validated mapping |
| R2 | all private object bytes, object keys, metadata/digests; matching D1 upload references | object manifest with count/bytes/checksums, cross-check missing/orphan objects, private access; no public URLs |
| Client | each owner's unsynchronized workout/focus/hydration drafts and other pending local state, tied to account and origin | owner-assisted supported export/preservation, no browser storage clearing/uninstall; do not copy session cookies |
| App | previous accepted artifact and exact SHA, deployment version, binding/access config metadata and migration compatibility | artifact checksum, provider rollback target and availability |

Nonsecret evidence manifest per component: environment label, resource identifier (redact if necessary), backup ID/path reference (not public URL), UTC snapshot time, cutoff/watermark, schema/migration version, item counts (if permitted), checksum algorithm/result, access-controlled custodian, restore target identifier, restore validation timestamp/result. If export cannot be retrieved or restored with documented scope, mark BLOCKED. A provider backup listing alone is insufficient. The in-app D1 recovery point excludes R2/private-file metadata, Supabase and device journals; it is not the full backup.

## D. Restore rehearsal

Only disposable resources and synthetic data for this assignment. An actual owner backup restore requires separate authorization and an access-controlled isolated target; do not copy real data merely for testing. For rehearsal, seed A/B with overlapping record IDs, distinct targets, edited routine/children, dated measurement, all import receipts, finance/project revisions, nutrition history, one private object per owner with matching metadata, and device-local pending drafts. Record fixture schema and expected invariants. Back up each fixture store at an agreed cutoff; restore into newly provisioned disposable destinations, never original bindings.

Verify checksums against captured artifacts, schema/ledger/policies/identity mapping, counts, foreign keys, exact restored records and ownership, R2 object digests/metadata and private authorization, receipt replay suppression, and preserved pending drafts. Verify current and previous artifact against restored schema; check no unintended migration. Prove A cannot read/write B, signed-out requests deny, and data is unchanged on rejected operations. Reconcile changes after snapshot before any actual authorized recovery. Never blindly overwrite current data with old backups or down-migrate.

## E. First-login acceptance matrix (actual isolated HTTPS deployment)

Use two disposable confirmed identities; no real accounts. Record before/after owner-scoped counts and checksums, not content. Keep fixture metadata versions and provider failure injection under QA control; no live fault injection.

| Case | Required assertion |
| --- | --- |
| Signed-out/unrelated | deny access and no initialized profiles or import writes |
| New A and existing B | correct validated identity, expected initialization only; B remains unchanged by A |
| Concurrent/repeated GET | same receipt IDs and counts, no duplicated routines/children or measurements |
| Unseen nutrition revision | intentional one-time target update; later dashboard edit preserved on same revision |
| Missing receipt on disposable restored copy | demonstrate replay hazard, then restore correct receipt with corresponding data |
| Invalid Training row after valid row | prior commit persists, invalid receipt absent; retry only completes missing work |
| Training/nutrition provider failure | exact prior commits identified; reload before retry; preserve subsequent edits |
| Receipt write failure | associated atomic batch rolls back; retry creates one complete receipt |
| Restore point and retry | restore receipts with targets/routines, no replay; other owner unchanged |
| Logout/provider failure | owner-only subscription deletion may persist despite failure; retry, verify second owner's subscriptions remain; review multi-device impact |
| Sessions/private files | token expiry/rotation, stale owner rejection, old-client omission compatibility, cross-account read/write denial, private R2 digest/access and real RLS |

After all cases pass, retain actual deployment SHA, run ID, result matrix and nonpersonal evidence. If any assertion fails, stop and inspect the affected disposable state; do not weaken tests. Independently verify backups of original owner resources and recovery capability and obtain both owners' explicit consent to expected initialization/import effects before first actual-owner session. The first GET is not read-only; an HTTP error is not proof of no writes. No first-owner session is authorized by this document.

## F. Rollback acceptance

Preserve prior provider deployment ID and exact artifact before publishing. Rehearse selecting previous artifact on isolated deployment without changing bindings or access policy; verify served revision, schema compatibility, login and owner-scoped persistence. Artifact rollback cannot undo imports or logout side effects. If schema is incompatible or writes occurred, stop and reconcile before a separately authorized recovery; never reset DB or blindly restore older state. Document recovery point, post-backup changes, rollback outcome and remaining risks.

## Verdict

Independent local persistence/backup rehearsal PASS. Worker regression implemented, canonical runtime verification pending. Original hosting identities, real backups, Supabase/R2 restore, hosted first-login and physical device acceptance remain external gates. Disposable fixture preparation GO; hosted disposable beta NO-GO until isolation/access confirmed; real-owner use NO-GO until verified backups, restore and first-login acceptance plus consent. Do not merge or deploy independently.
