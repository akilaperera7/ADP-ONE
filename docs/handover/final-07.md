# Agent 07 — authentication and data integrity release gate

Status: PARTIAL — two narrow backend fixes implemented; focused regression passes. Live release remains blocked pending staging identity, persistence and backup verification. Base: 6832be861308e616ee49a8b55ac0ac4c7cfb86d4 (PR #11). Code commits 2ee17c7f662d51c43730f3fb2c57045392a67df4 and 7b3682e4487f1ee74184321d246515f767ed9089; tests d24db6934213c115a6593c2238cd074d917c9762. No migrations or provider configuration changes. No production record reads/writes.

## Architecture and ownership

- Mounted client: components/fitness/store.tsx, auth.tsx and OneApp. Account-change storage event reloads other tabs; refresh sequence/generation protect against stale responses and local writes. Sample data is session-local, not cloud records. Actual owner is provider-validated; current shared store sends X-ADP-Expected-Account for mutations.
- Supabase Auth verifies access tokens and rotates refresh tokens through Secure, HttpOnly, SameSite=Lax cookies. Worker uses publishable key and validated user bearer token, not a service-role key. API JSON is private/no-store, with Cookie variance. Login/logout route checks origin and returns generic errors; logout also removes owner push subscriptions (cross-device behavior still needs review).
- Supabase nutrition_logs owns new food diary entries; legacy D1 meal entries remain in original storage. Merged reads prefer Supabase by ID; existing duplicate deletion is explicitly blocked. training_plan_imports is a Supabase import source; durable workout/routine data is D1. Import receipts are in D1.
- D1 owns workouts, routines, exercises, sets, food catalog, recipes, targets, measurements, hydration, academics, courses, study sessions, tasks, habits, projects, financial documents, calendar, reminder settings/receipts and D1 recovery points. R2 owns private PDFs, with D1 owner-scoped metadata and scanner verdict/digest validation. Local storage holds device preferences and account-scoped journals (workout/focus/hydration), not authoritative history.
- Source: lib/fitness/server-auth.ts, private-files.ts, nutrition-logs.ts, recovery.ts; app/api/{auth,fitness,recovery}/route.ts; scripts/qa/{test-worker,test-project-files,local-worker}.mjs; docs/nutrition-storage.md. Historical architecture docs do not prove deployed bindings.

## Actual findings and corrections

1. Transient provider errors (408/409/425/429/5xx) and incomplete successful auth responses were capable of being treated as invalid sessions. Now return a retryable 503 without authorizing or clearing cookies. Definitive invalid refresh still clears cookies. No bypass or automatic retry storm added. See Supabase Auth error codes: https://supabase.com/docs/guides/auth/debugging/error-codes.
2. Private-file handler dropped rotated session cookies on thrown downstream exceptions. Capture auth cookies and include them in error response; owner checks and file authorization unchanged.
3. Connected ADP Fitness Supabase project: healthy, metadata-only SELECT against pg_class/pg_namespace and pg_policies confirmed RLS enabled on both public tables (nutrition_logs and training_plan_imports). Nutrition SELECT/INSERT/UPDATE/DELETE authenticated policies enforce auth.uid() = user_id; UPDATE has USING and WITH CHECK. Training import ALL policy has both. No anonymous policy was observed. Live deployment-to-project binding remains unverified. No user-table queries were executed.
4. Security advisor: leaked-password protection disabled (WARN). Owner should review availability and enable through approved provider change later: https://supabase.com/docs/guides/auth/password-security#password-strength-and-leaked-password-protection. Grants metadata also shows anon/authenticated have broad privileges on nutrition_logs including TRUNCATE/TRIGGER/REFERENCES. RLS restricts normal row CRUD, not every SQL operation; broad grants are unnecessary for app use. Audit actual API exposure and plan least-privilege revocation separately, only after backup/compatibility review and owner approval. No grant changes made.
5. Expected-account header is optional in shared changedAccount helper; existing current store sends it, private-file mutations require it. Older clients omitting the header need an explicit compatibility/negative test before tightening all mutation routes. Authentication still derives ownership from provider identity; this is a stale-tab safeguard gap, not proof of cross-owner access.
6. Special iPhone staging host uses fixture profiles and a hosting identity header or QA key. Verify ingress strips spoofed hosting identity headers and staging binds exclusively to disposable stores. Do not treat this chooser as real Supabase authentication.
7. Recovery snapshots cover selected D1 tables only, not Supabase diary/import rows, R2 object bytes, external provider sessions or all device-local journals. D1 recovery restore is a batch with undo point and revision advancement. It is not a complete multi-store backup. Legacy snapshots after additive column changes require fixture restore checks; no cross-store atomic restore is claimed. Nutrition edits lack a general revision CAS; do not claim all record types have stale-write protection. Concurrent refresh and cross-device logout/late response races need actual browser/provider tests.
8. Reviewed relevant auth/fitness/file source for obvious credential exposure: uses environment values and generic error output; no service-role key observed in inspected paths. Repository-wide secret/history scan and hosting secrets metadata NOT RUN. Do not paste credentials into chat, logs or Git.

## Evidence and verification matrix

Fresh focused suite: Node 22.16.0, global TypeScript 5.8.3 (not pinned release toolchain). Exact Git blob hashes verified for patched server-auth.ts 0cefb0917af1a03809b71dfee8e059230a3426e4, private-files.ts c844f576ea5990a18dc6310c962b30981ee622f3, tests/auth-session-recovery.test.mjs b9dffadae5bed2761ac75a474a2c3f459d29a7d4. PASS 19/19, 0 failures; 7 top-level tests, 12 nested status cases. Negative control using exact candidate blobs 86f17856d98570334ce3933796ad6776ddf2a112 and d110088c48423b97e18124c600dbd83df5e90830: 7 pass / 12 fail, exit 1, confirming regression sensitivity. Initial copy typo corrected before hash-matched run. Fixture provider/runtime, not live auth.

| Gate | Evidence / state |
| --- | --- |
| Supabase RLS | PASS metadata, live negative token-based requests NOT RUN |
| Access refresh, temporary provider failure, invalid refresh, cookie safety | PASS focused fixtures |
| Private file failure after token rotation | PASS focused fixture; full D1/R2/scanner run NOT RUN here |
| Login/logout, actual cookie restore and two-device behavior | NOT RUN live; PR #17 covers synthetic WebKit work; coordinate Agent 06 |
| Account ownership | PASS helper mismatch fixture and RLS metadata; full browser/Worker isolation NOT RUN here |
| Finance/course/project stale revisions, old-client document version guard, D1 restore/undo, daily snapshot dedup | Existing test-worker/test-project-files scripts inspectable; fresh execution NOT RUN here |
| Hydration retry/reload | Prior candidate report 7/7 isolated; not rerun by Agent 07 |
| Nutrition legacy/D1 duplicate protection | Source reviewed; real data compatibility and concurrent edits NOT RUN |
| Duplicate prevention, all-collection persistence, migrations | Partial existing source/test evidence only; full pinned gate NOT RUN |
| Backup/restore | D1 mechanism reviewed; independent Supabase and R2 backup/restore and legacy schema compatibility NOT RUN |
| Secret scanning, live hosting bindings, private scanner/ingress | NOT RUN |

Reproduce in authorized checkout:
    pnpm install --frozen-lockfile
    pnpm exec tsc --noEmit --incremental false
    node --test tests/auth-session-recovery.test.mjs
    node --test tests/*.test.mjs
    pnpm run build
    node scripts/qa/test-worker.mjs
    node scripts/qa/test-project-files.mjs
Use Node 24 and pnpm 11.25.0 for release. Private git clone in this chat failed DNS resolution, pnpm absent. Existing QA PR #14 has reported workflow evidence in agent context; connector lookup for its PR-triggered head returned no runs, so this is not a fresh confirmation. Agent 08 owns consolidated workflow. No duplicate workflow added.

## Migration, backup and rollback

No schema changes in this PR. Before releasing, Agent 09 must confirm exact hosted revision and staging bindings, inspect actual migration history against drizzle files, and establish access-controlled, independent D1/Supabase/R2 backups with checksums and restore rehearsal on disposable instances. Do not export private rows into Git/chat. Retain previous deployment and recovery ref. If candidate fails, stop writes and switch staging deployment back to previous verified application SHA; do not revert database schema blindly or overwrite newer records with an old snapshot. For actual production incident, owner approves recovery point and reconcile post-backup changes before any restore. Keep original live stores intact. No production configuration changed.

## Exact live gate / owner-assisted step

Owner or Agent 09 confirms private HTTPS staging uses isolated D1/R2 and a disposable Supabase project, not production; provides authorized staging access via normal sign-in (no credentials in chat). Create two disposable confirmed accounts there, then Agent 06/07 run real login, reload, access expiry/refresh, logout, cross-tab switching and cross-account negative reads/writes, network failure/retry, stale mutations, backup/restore on fixture data. Verify direct Supabase ownership via each fixture user's bearer token, anonymous denial, private scanner and ingress. On physical iPhone verify both accounts can restore sessions. Only after staging passes, owner personally signs into each existing account through the authorized private app and confirms expected historical records are visible without edits. Record PASS/FAIL and deployed SHA, never passwords, tokens or private record content.

## Coordination

Agent 05 (#16): finance conflict/retry browser gate remains; no finance code edited.
Agent 06 (#17): extend browser acceptance for expiry and cross-tab logout; new tests supplement not replace WebKit.
Agent 09: confirm binding isolation, ingress header trust, migration state and multi-store recovery.
Agent 10 (#11): integrate this branch only after scoped review and authoritative CI; retain remaining live release gates. No merge or deployment by Agent 07.

## Issue #30 — hosted authentication release blocker (2026-11-28 follow-up)

Source-level blocker FIXED; hosted acceptance remains OPEN. Continued PR #22 from 8527a6355ee9bf9cb47d5f49ece3312994467524, latest combined reference at assignment 0c83b006895db513207b719123ddd5bdb3ea1cf6 (draft #21). Do not replay old fixes. Code/test tip 44e745c6332bc2c60bb3ec17d8027a99e9e03daf. This section supersedes earlier description of the historical staging bypass.

Root cause: app/page.tsx redirected the historical hostname to the fixture chooser; server-auth.ts and app/api/auth/route.ts selected fixture identity and blocked real login/logout; app/api/fitness/route.ts bypassed nutrition Supabase and training imports for that identity. The legacy chooser also trusted a hosting identity header or QA key.

Corrections: remove hostname-dependent page redirect, auth/session overrides and data routing; retired /api/staging returns 404 on GET and POST, sets no cookies. Former fixture helper exports are inert, for compatibility with any stale imports. Real authentication now follows the normal Supabase path regardless of hostname, and authenticated nutrition/import routing is unchanged from ordinary real-user behavior. Local mock provider still requires explicit ADP_LOCAL_QA=1, configured loopback provider URL and loopback incoming request URL at auth entry points; a forged Host header alone does not enable it. Local preview /staging-accounts and scripts/qa/local-worker.mjs remain unchanged. Do not set local QA bindings in hosted environment. Historical fixture records are not migrated, deleted or mapped to real owners.

Fresh PASS: 24/24 focused Node tests, zero fail/skip, Node 22.16.0 / globally installed TypeScript 5.8.3; includes original 19 and five new cases. Actual committed source executed with fixture runtime/provider; retired helper/route executed, main page/auth action/nutrition route checked statically. No real provider requests or records. Exact Git blob matches verified:
- server-auth.ts 7526a86c5d9b869550555eacce67d0110cffb537
- iphone-staging.ts b0865b554002ef6c4096598052304f4749cdcb67
- app/page.tsx 2238dc8ae3fda0ce44cc222716bcc996b762fd36
- app/api/staging/route.ts 24e3aaa0164a151108b1fe7f68aeaaca31b1e44f
- app/api/auth/route.ts 6cf03eb162767ea1cd097057030847ef92f3a678
- app/api/fitness/route.ts 52e8f899ed59d3cc5865523793f4bef2f9fc9f07
- tests/auth-session-recovery.test.mjs 191eccb8f57598aa2421e9a6c86ceea394c39c18
- existing private-files.ts c844f576ea5990a18dc6310c962b30981ee622f3 (unchanged)

Five additional checks: hosted requests with old fixture cookie/headers cannot authenticate even under loopback QA config; historical hostname with hosted provider config rejects fixture-only cookies and validates provider token through mocked user endpoint; local mock requires opt-in and loopback URL; both retired chooser methods and helper cannot grant identity; source routes contain no old fixture overrides and restore nutrition/import path.

NOT RUN: actual login POST/logout POST, full pinned typecheck/build/Node/Worker/WebKit regression on this SHA, real HTTPS session expiry or cross-tab switching, live owner isolation and staging migration/backup checks. Private git DNS still unavailable and zod/pnpm unavailable in this container. No Actions runs returned for code/test head by connector; do not equate isolated PASS with release CI. Agent 08 must run existing canonical workflow after Agent 10 integrates all #22 source/test changes. Agent 09 must restore existing private Sites access, verify real provider config and isolated bindings without QA flag, then test hosted sign-in with two disposable accounts. Issue #30 remains open until live acceptance. No production settings, data, main or deployment changes.
