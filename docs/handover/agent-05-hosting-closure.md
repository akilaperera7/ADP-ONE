# Agent 05 — owner-assisted Sites recovery and isolated fallback
29 November 2026 | Issue #32 | Approval-gated runbook, not publication authorization.

## Evidence and decision
PR #21 remains draft at 6ae5e4ab28410d894e40527f0945ac9369a54b3c; run 46148113311 job 140988519060 completed successfully, including revision-stamped build for actual merge checkout d8eadd13b08e113f25060a3f2a1d0be017800084 (log explicitly says NOT DEPLOYED). Evidence artifact 15264886994 exists, not expired at inspection. PR #42 run 46305957474 green; #43 run 46305980300 failed Calendar/Settings Chromium stage. Neither is integrated. Historical deployment PR #18 at 34306d20f8491d614438404abc7258111a196411 before this docs delta. Do not replay older #18 changes. Owner approval and final integrated CI still required. Source manifest at combined SHA names project appgprj_6b085d85b40c8191a6cb22c2ec8cca3c, D1 DB, R2 BUCKET; Vite local DB UUID is a placeholder. No hosting lookup repeated, no services created, no personal data read.

## A. Owner recovery: read-only actions in original Sites dashboard
1. Sign into the original primary ChatGPT account/workspace. Open the existing Sites dashboard already located by the owner, not a guessed URL. In order, open ADP One iPhone Staging (Nov 26), ADP One (Nov 23), ADP One — Personal Command Center (Nov 20). Use the project management/editor information actually present, not publish or preview as a signed-in real app user. For each, record the visible project ID (if shown in project details or the existing management URL), name, creation date and whether management access works. Capture a redacted screenshot of each project header/details. If ID isn't exposed, record UNKNOWN and request the provider's confirmation through support; do not inspect credentials or guess ID from name. The exact manifest ID above must match. If matching project is production or shares live data, it is NOT a disposable beta target.
2. For the matched project and separately identified staging target, complete this sheet with evidence timestamp, verifier and screenshot/reference. Do not send keys, cookies, passwords, private record contents or full environment dumps.

| Field | Owner-observed value / evidence |
|---|---|
| Exact name + project ID + owner/workspace | UNKNOWN |
| Existing staging vs production classification | UNKNOWN |
| Owner management access and permitted deploy operator | UNKNOWN |
| Existing HTTPS origin, deployment ID, revision, date | UNKNOWN |
| Audience policy, two permitted testers, denied unrelated identity | UNKNOWN |
| DB binding physical D1 UUID/name and isolated/live classification | UNKNOWN |
| BUCKET physical R2 name/account and isolated/live classification | UNKNOWN |
| Actual Supabase project ref, isolated/live classification | UNKNOWN |
| SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, APP_ORIGIN names present and match target (no values except approved public origin/ref) | UNKNOWN |
| ADP_LOCAL_QA / ADP_IPHONE_QA_KEY absent; scanner/push/connector dependencies classified | UNKNOWN |
| Migration ledger and whether publish automatically migrates | UNKNOWN |
| Previous deployment ID, exact revision, retained artifact, supported rollback | UNKNOWN |
| Provider-supported exact artifact import or Git revision-pinned build method | UNKNOWN |
| Backup/restore rehearsal reference from Agent 06 | UNKNOWN |

3. If settings are inaccessible or no matching ID, ask provider support: "Please confirm which existing project in my original account corresponds to appgprj_6b085d85b40c8191a6cb22c2ec8cca3c, restore authorized management access, and identify supported revision-pinned deployment, private audience, storage-binding metadata, automatic migration behavior and rollback options. Do not replace, migrate or delete any project or data." Do not repeat historical 404. If original project has live bindings, retain untouched; choose an already isolated authorized target or request approval for fallback B.
4. Once metadata is available, Agent 06 independently signs off physical resource isolation, backups, recovery and first-login acceptance. Supervisor approves exact SHA plus explicit owner permission for private deployment. Use existing provider-supported mechanism ONLY; no verified Sites upload command exists. Retain old deployment and artifact. If provider builds from source, pin exact SHA, require stamped-build wrapper and complete CI; if provider accepts artifact, record checksum and exact artifact identity. No owner login: GET fitness and logout can write.

## B. Alternative — dedicated Cloudflare Worker and disposable stores
Proposal only. Requires owner approval to provision, separate deployment configuration review by Agent 08, and Agent 06 safety acceptance. Do not use existing Sites project, account-scoped personal data, live Supabase project, or local placeholder bindings. Use a separate Cloudflare account if feasible (otherwise explicitly scoped dedicated resources); choose NEW unique staging-only names, never overwrite. No automatic provisioning in this task.

### B1. Approval and local build (no remote writes)
On Linux, in owner-authorized Git checkout, Node 24/pnpm 11.25.0:
```bash
set -euo pipefail
git fetch origin release/mobile-combined-20261128
: "${APPROVED_SHA:?Supervisor must supply exact CI-approved full SHA}"
git worktree add --detach ../adp-private-beta "$APPROVED_SHA"
cd ../adp-private-beta
pnpm install --frozen-lockfile
pnpm exec tsc --noEmit --incremental false
node --test tests/*.test.mjs
node scripts/prepare-private-staging.mjs "$APPROVED_SHA"
node scripts/qa/test-worker.mjs
node scripts/qa/test-project-files.mjs
node scripts/qa/package-shell.mjs
test "$(cat dist/client/staging-revision.txt)" = "$APPROVED_SHA"
```
Run canonical browser matrix in CI on same revision. Archive intended dist only, retain SHA256 and exact stamped marker (do not claim historical artifact contains deployable dist without inspecting). Retain generated dist/server/wrangler.json as reference; NEVER deploy it as-is. Compare tested PR merge tree with approved commit; if different rerun complete verification. Do not reuse SHA stamp from different commit.

### B2. Provisioning gate — explicit owner approval required
Owner creates separate empty Supabase project in dashboard; apply only reviewed schema/policies to this disposable project (nutrition schema and import dependencies need Agent 06's source/policy inventory; do not copy production data or export credentials). Configure exact beta HTTPS origin as Site URL and permitted redirect paths; two synthetic confirmed accounts, disable open signup if supported by agreed test flow. Validate RLS and negative owner queries. Do not use service-role key in Worker. Keep project ref and publishable key in owner-managed configuration. In Cloudflare dashboard verify selected account, confirm unique worker/database/bucket names; then provision only fresh D1 and R2 using dashboard or pinned CLI. Example commands, AFTER written approval and unique names confirmed:
```bash
: "${BETA_DB_NAME:?New approved disposable D1 name}"
: "${BETA_BUCKET_NAME:?New approved disposable R2 name}"
pnpm exec wrangler whoami
pnpm exec wrangler d1 create "$BETA_DB_NAME"
pnpm exec wrangler r2 bucket create "$BETA_BUCKET_NAME"
```
Record returned D1 UUID and R2 bucket; have Agent 06 compare with original resources. Bucket must remain private (no public r2.dev/custom domain). Do not run if any name or account is ambiguous.

### B3. Prepare separate config (not a source change)
Create dist/server/wrangler.private-beta.json next to generated config, retaining built Worker entrypoint, compatibility date/flags and assets paths and behavior. Inspect ALL keys; do not carry over any original account, routes, environments, service/connector bindings, secrets, vars, durable resources or triggers unless separately reviewed as isolated. Explicitly set new unique worker name, approved Cloudflare account_id, workers_dev=false, preview_urls=false, routes=[]; remove singular route and environment overrides. Replace d1_databases with exactly one binding DB (new database_name, database_id, migrations_dir="../../drizzle"); replace r2_buckets with exactly one BUCKET (new bucket name). Confirm relative paths resolve from dist/server; confirm all 21 journal entries 0000–0020 match top-level SQL files in order at inspected SHA, or review changed journal on final SHA. Set APP_ORIGIN and SUPABASE_URL only to verified beta values; supply SUPABASE_PUBLISHABLE_KEY via provider-managed secret/config; never print it. Do not enable fixture flags. Scanner and notification capabilities require separate provider review; no scanner bypass or fake clean verdict. Managed Sites connector capability is not equivalent to standalone Cloudflare: verify unsupported integrations fail safely, and have Agent 08 approve any genuine deploy adapter defect before code changes. Normal Supabase auth source no longer uses hosted fixture override, but real hosted acceptance is still required.
```bash
CFG=dist/server/wrangler.private-beta.json
pnpm exec wrangler deploy --config "$CFG" --dry-run
pnpm exec wrangler d1 migrations list "$BETA_DB_NAME" --config "$CFG" --local
```
Confirm dry-run output names correct and no placeholder UUID, live ID, route or preview. Test migrations on isolated local emulator; inspect SQL, backup/rehearsal and migration ledger. Only after Agent 06 approval and owner permission for remote writes:
```bash
pnpm exec wrangler d1 migrations list "$BETA_DB_NAME" --config "$CFG" --remote
pnpm exec wrangler d1 migrations apply "$BETA_DB_NAME" --config "$CFG" --remote
pnpm exec wrangler d1 migrations list "$BETA_DB_NAME" --config "$CFG" --remote
```
Use explicit config and confirmed physical target every time. CLI help and pinned version must confirm options before running; stop if schema/ledger mismatches. No automatic migrations against original stores.

### B4. Publish privately, separately authorized
First deploy new Worker with NO routes, workers_dev=false, preview_urls=false (explicit config and reviewed runtime secrets). Use provider secret entry in owner UI or approved protected secrets file outside repository; note secret put can itself deploy a version. After unreachable deployment, verify there are no public endpoints. Configure worker-level Cloudflare Access on this individual Worker for both production and previews; allow only two named tester identities, no Bypass/Everyone. Never configure account-wide policy. Confirm Access is active BEFORE enabling the single approved HTTPS custom domain or workers.dev route. If worker-level Access unavailable, require hostname policy preconfigured before exposing route and deny every bypass; otherwise STOP. Ensure config does not re-enable preview URLs; no production domain. Record actual deployment ID, exact verified origin, version and policy. Test signed-out and unrelated identity denial on root, assets, API and alternate origins; verify allowed tester reaches real Supabase sign-in. Do not treat Access identity headers as application user identity; app user derives from verified Supabase session.
Authenticated disposable smoke:
```js
const r = await fetch('/staging-revision.txt', {cache:'no-store',credentials:'same-origin'});
console.log(r.status, (await r.text()).trim());
```
Compare exact approved SHA, content not login HTML. Verify HTTPS TLS, private/no-store responses, PWA manifest/icons/service-worker, stale cache update and installed iPhone Safari. Agent 06 runs two disposable account import/idempotence/cross-account tests, reload, logout, backups and restore rehearsal; first GET is write-capable. No actual owner sign-in or live import. A first-time fallback has no previous accepted version: record this as no rollback until baseline accepted, maintain route-off switch and retained artifact. For later releases use verified prior Worker version rollback only after schema compatibility review; no DB down migration. On failure disable exposure (preserve isolated resources), retain evidence and restore prior accepted private version if compatible. No data restoration without explicit approval.

Provider references (reviewed documentation; no provider calls):
- https://developers.cloudflare.com/workers/configuration/cloudflare-access/
- https://developers.cloudflare.com/workers/configuration/routing/workers-dev/
- https://developers.cloudflare.com/workers/wrangler/configuration/
- https://developers.cloudflare.com/d1/reference/migrations/
- https://developers.cloudflare.com/workers/configuration/secrets/
- https://developers.cloudflare.com/workers/versions-and-deployments/rollbacks/
- https://supabase.com/docs/guides/auth/redirect-urls
- https://supabase.com/docs/guides/getting-started/api-keys

## Status
Independent read-only repository/CI inspection and owner/fallback procedure complete. No local full build rerun, no remote CLI, no hosted test, no infrastructure provisioning. Exact fallback config and Supabase schema cannot be finalized safely without owner-approved resource identities, final SHA and Agent 06/08 review. No hosted URL. Overall deployment BLOCKED on external owner access/approval, not application implementation. Keep #32 open.
