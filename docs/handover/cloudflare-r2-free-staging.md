# ADP One private Cloudflare staging

## Resources and scope

The release target is the isolated Cloudflare Worker `adp-one-staging`, using the existing D1 `adp-one-staging-db` (UUID `324e134b-db45-4429-90d7-53d541f7839e`, WEUR) and Supabase project `ADP One Staging` (`zixwcuzqwgekdhsgrqpx`, Frankfurt, organization Free). Use the existing Cloudflare account with Workers subdomain `chatackhiieng`. The configured origin is `https://adp-one-staging.chatackhiieng.workers.dev`. The origin is a configuration target and has no live acceptance evidence. The Nov 30 Cloudflare read-back showed zero Workers, Pages or zones, an empty staging D1, R2 disabled and Access disabled. The staging Supabase catalog showed zero Auth users, zero Storage buckets and zero Storage object policies. Both application Postgres tables have RLS enabled and one policy each. See the [earlier rollback-only ownership verification](https://github.com/akilaperera7/ADP-ONE/issues/32#issuecomment-7262908305).

This beta uses Supabase Auth and PostgREST for the existing diary and training import integration. Course PDF upload, download and deletion are outside this beta. The Worker has no object storage or scanner binding and file writes fail before any metadata mutation. A private bucket requires a separate scan-before-serve adapter and reviewed policies. For that later change, use server-controlled ingestion into private quarantine and verify size and digest, scanner verdict, owner-scoped access, retry, delete and restore. Authenticated direct write access would circumvent scanning. Keep ADP Fitness and original Sites resources isolated from this work.

The original `.openai/hosting.json` and Vite binding placeholders support Sites and local QA. Always deploy the standalone `dist/server/wrangler.staging.json` explicitly. The generator makes a new config with the existing staging UUID, Worker-first assets, no routes, `workers_dev=false` and `preview_urls=false`. The Worker requires the exact HTTPS origin, isolated Supabase binding and authenticated ingress before serving any asset or API. The default ingress uses two independent high-entropy HTTP Basic credentials on the Free Worker. The optional Access mode validates signed Cloudflare assertions. App Auth is still required for owner-scoped data. The staging flag refuses new signup before calling the Auth provider.

## Release engineer build

Land only the reviewed hosting changes on the authorized candidate through the integration engineer. Compare against the original local hosting files if the owner recovers them. Keep the final approval, CI run, exact approval SHA, staging artifact checksums and test record together. Verify the two Training art files exist with nonzero size on the real Git checkout. Both large binary blobs were unavailable to the connector in the reconstruction used for local validation.

From a fresh, clean checkout of the exact approved SHA using Node 24.22.3, pnpm 11.25.0 and project Wrangler 4.92.0:

```bash
set -euo pipefail
export WRANGLER_SEND_METRICS=false WRANGLER_WRITE_LOGS=false
: "${APPROVED_SHA:?Set the exact approved full SHA}"
test "$(git rev-parse HEAD)" = "$APPROVED_SHA"
test -s public/assets/training-dumbbell-v2.png
test -s public/assets/vegeta-muscle-pair.png
pnpm install --frozen-lockfile
pnpm exec tsc --noEmit --incremental false
node --test tests/*.test.mjs
node scripts/prepare-private-staging.mjs "$APPROVED_SHA"
node scripts/prepare-r2-free-staging.mjs "$APPROVED_SHA"
node scripts/qa/test-r2-free-worker.mjs
node scripts/qa/test-worker.mjs
node scripts/qa/test-project-files.mjs
CFG=dist/server/wrangler.staging.json
pnpm exec wrangler deploy --config "$CFG" --dry-run --outdir ../adp-worker-package
test "$(cat dist/client/staging-revision.txt)" = "$APPROVED_SHA"
sha256sum "$CFG" dist/server/adp-staging-worker.mjs dist/server/adp-staging-access.mjs
```

With a fresh disposable local path, run `pnpm exec wrangler d1 migrations apply DB --local --persist-to ../adp-d1-rehearsal --config "$CFG"` then repeat with `migrations list` instead of `migrations apply`. Expect zero pending. Preserve archive checksums covering the whole artifact, including server chunks and client assets. Never distribute credentials or real data with the artifact.

## Dashboard and release gates

1. Keep the Cloudflare account on confirmed Workers Free and retain zero R2, paid logging or add-on services. Zero Trust Free checkout explicitly requests consent to monthly charges over free limits. It was left unactivated. Use the Worker Basic ingress below, subject to S05 approval and physical Safari/Home Screen acceptance. The GitHub account-level Actions budget showed $0 and Usage blocked. The integration engineer must confirm included minutes and artifact storage and account for automatic triggers before any authorized push.
2. Staging Supabase **Authentication → Sign In / Providers** must show new signups off, anonymous sign-ins off, email confirmation on. In **URL Configuration** keep the exact staging HTTPS Site URL. Add a precise redirect only if a reviewed account workflow needs one. Create exactly two approved disposable, confirmed testers via the owner dashboard for first hosted checks. The release uses password sign-in. Test accounts and invite email actions require owner approval.
3. Obtain explicit owner authorization for the exact revision and verify the isolation, rollback and ingress gates. The initial deploy config has zero routes, workers.dev off, previews off, and denies all requests if the ingress secret is absent. Verify these properties in the dry run and confirm no alternate routes exist in the target account. After approval of this inert bootstrap, deploy only the generated config:

   ```bash
   pnpm exec wrangler deploy --config "$CFG"
   ```

4. Generate two independent 43-character base64url passwords from 32 random bytes on an owner-controlled device. Store the plaintext credentials only in the owner password manager and provision each tester privately using an approved encrypted channel. The site usernames are `tester1` and `tester2`. Compute each lowercase SHA-256 digest of the exact string `username:password` without a trailing newline. The following owner-terminal command hides typed passwords and sends only the two digests through Wrangler’s secret input. Repeat for rotation with two independently generated credentials. Never paste passwords or hashes into tickets, source, app settings or public messages.

   ```bash
   read -rs -p 'tester1 password: ' adp_password_1
   printf '\n'
   read -rs -p 'tester2 password: ' adp_password_2
   printf '\n'
   adp_hash_1=$(printf '%s' "tester1:$adp_password_1" | openssl dgst -sha256 -r | cut -d' ' -f1)
   adp_hash_2=$(printf '%s' "tester2:$adp_password_2" | openssl dgst -sha256 -r | cut -d' ' -f1)
   unset adp_password_1 adp_password_2
   printf '%s,%s' "$adp_hash_1" "$adp_hash_2" | pnpm exec wrangler secret put STAGING_BASIC_SHA256 --config "$CFG"
   unset adp_hash_1 adp_hash_2
   ```

   In **Settings → Variables and Secrets**, add the staging `SUPABASE_PUBLISHABLE_KEY` as a secret. Verify presence by name only. The source config owns `APP_ORIGIN`, `SUPABASE_URL`, `ADP_STAGING_INVITE_ONLY` and `STAGING_INGRESS`. Leave `BUCKET`, scanner, connectors, service-role key, VAPID/scheduler secrets and QA overrides absent. Keep workers.dev and previews off after changes and verify the active revision. HTTP Basic is separate from application sessions. For ingress revocation, disable the route immediately, then rotate the relevant credential. App logout does not clear credentials cached by the browser. Confirm tester-device behavior before broadening use.
5. On explicit authorization for staging writes, verify the remote ledger using `pnpm exec wrangler d1 migrations list DB --remote --config "$CFG"`. Confirm the exact approved UUID and prior snapshot/export or empty-state record. Apply the reviewed pending migrations once with `pnpm exec wrangler d1 migrations apply DB --remote --config "$CFG"`, then list again. Supabase already has the staging schema. Apply no Postgres migration for this patch.
6. With explicit owner approval, effective Worker ingress configured and independent review recorded, enable only the protected workers.dev endpoint in **Settings → Domains & Routes**. Keep previews off. Keep the source configuration route-disabled for future deploys, and re-check dashboard route state every release. First check a signed-out browser and invalid ingress credentials against root, JS chunk, service worker, API and marker. Require a Basic 401 challenge with zero application bytes. Verify alternate hostnames and previews remain unavailable. On bypass or uncertain result, disable the route immediately.
7. With two approved disposable app accounts and independent ingress credentials, verify the exact marker, static assets and PWA, app sign-in, secure cookies, account switch, expired session and refresh, origin and ownership rejection, signup denial and disabled course files. Test hydration/diary/import persistence and first-login/recovery per [S05 and #46](https://github.com/akilaperera7/ADP-ONE/pull/46). Measure cold/warm requests and D1 usage against Workers Free limits, especially first login and the heaviest API actions. Desktop/local tests do not validate hosted Free CPU budgets or physical iPhone Safari. Record deployment/version IDs, measured results, access settings and signed-off revision.

### Optional Cloudflare Access ingress

Use only if the owner establishes a compliant Free enrollment without authorization for paid overages. Generate with `node scripts/prepare-r2-free-staging.mjs "$APPROVED_SHA" access`, then repeat the built Worker and dry-run checks. In **Workers & Pages → adp-one-staging → Access**, apply **All traffic** protection with exact tester-email Allow policy and no Bypass, broad domains, service tokens or preview URLs. Add `CF_ACCESS_ISSUER` (exact HTTPS team domain), `CF_ACCESS_AUD` (application audience) and `CF_ACCESS_EMAILS` (comma-separated exact tester addresses) as secrets in addition to the Supabase publishable key. This mode does not accept Basic credentials. Before promoting, verify actual edge denial and signed allowlisted JWT delivery to the Worker. Keep all traffic disabled until the edge policy is verified.
## Withdrawal, rollback and recovery

First disable the Worker-specific workers.dev route and verify signed-out access to all application paths fails. Keep the configured ingress check in force. On first release there is no prior Worker version, so remain withdrawn until the retained known-good artifact and routes are verified. For a subsequent release, with authorization and compatible database schema, deploy a verified previous Worker version via **Deployments → Rollback** or run `pnpm exec wrangler rollback "$PREVIOUS_VERSION_ID" --config "$CFG"`. Audit route flags, effective ingress policy, bindings, secret presence and the served revision before reopening. Avoid rollback to any historical version that lacks ingress protection.

Worker rollback does not roll back data. Before authorized staging mutation, capture the isolated D1 ledger, UTC cutoff, export checksum/Time Travel bookmark and Supabase schema/policies plus supported Auth and application backup/restore. The D1 export command is `pnpm exec wrangler d1 export DB --remote --config "$CFG" --output "$OWNER_ENCRYPTED_PATH"`. Confirm that the destination is owner-controlled. Supabase Free recovery must be verified for the needed scope, including Auth identity continuity, before relying on it. No Storage object copy exists for this beta. Restore only under separate authorization after checking data/ledger integrity, import receipts, revision compatibility and cross-owner isolation in a disposable rehearsal. First GET to fitness and logout can write. Keep real accounts out of the beta until the separate owner-data safety review is accepted.

References: [Worker Access](https://developers.cloudflare.com/workers/configuration/cloudflare-access/), [Wrangler configuration](https://developers.cloudflare.com/workers/wrangler/configuration/), [Workers limits](https://developers.cloudflare.com/workers/platform/limits/), [D1 commands](https://developers.cloudflare.com/d1/wrangler-commands/), [Supabase Storage buckets](https://supabase.com/docs/guides/storage/buckets/fundamentals).

## 30 November validation record

Workers plans showed **Free · $0 · Current plan** in the account dashboard. Supabase Staging public signup was disabled and verified after reload, anonymous sign-ins were already off and email confirmation was on. Site URL was changed from localhost to the exact staging HTTPS target and verified after reload, with the redirect list empty. No accounts or buckets were created. Zero Trust stayed off because checkout requests overage authorization. Worker Basic ingress is the default no-checkout path and requires S05 and hosted acceptance. The configured host has not been opened to traffic.

Local reconstruction `6e98b53d5fb39d20916e03cb8583450102371f5d` passed pinned install, TypeScript, 146 regression tests, the stamped production build and PWA asset checks, the built R2-free Worker in both ingress modes with synthetic credentials and Supabase Auth responses, existing Worker ownership/recovery and local R2/scanner control tests, all 21 local D1 migrations and empty follow-up ledger, and Wrangler dry-run. Dry-run packaged 56 modules and read 72 assets, with gzip Worker size around 538 KiB. That commit is a local validation identity. It includes zero-byte stand-ins for two inaccessible Training binary blobs, and is ineligible for deployment. The patch excludes these placeholders. Rebuild and reverify from an authenticated full checkout of the exact approved integrated candidate. No push, Actions run, remote migration, deployment or hosted login was initiated.


## S05 correction supplement — supersedes earlier withdrawal instructions

This candidate remains **NO-GO** until independent review, exact-checkout verification, owner authorization and hosted acceptance. Basic only; leave Zero Trust and R2 disabled. Do not select optional Access. All accounts and records are disposable and synthetic. No real-owner data.

- The Worker labels post-auth dispatch with X-ADP-Staging-Ingress: accepted, even when the app returns 401/403; ingress denial is labelled denied. Missing marker, network failure or invalid revalidation locks the staging client. Malformed Basic encoding is a 401 challenge; misconfiguration remains 403. The staging client hides the old tree and portals, aborts its generation, remounts after a fresh marked /api/auth response, and revalidates every 30 seconds in the foreground (10-second hard deadline per probe) and on cold launch, reconnect and resume/back-forward restore. Auth mutation forces reload; app sessions are separate. Server-side writes already accepted cannot be undone by browser abort. Staging uses memory-only workout journals; previously persisted journals are purged best-effort. Unsaved drafts can be lost when backgrounded or locked; production persistence is unchanged.
- Staging's generated SW replaces only the staged artifact, deletes old ADP shell caches, stores no app/API content and renders only a generic inline offline lock page on navigation failure. Registration/update failure is a fixed diagnostic without request details; no logs containing headers, credentials, cookies, or provider responses. A device can retain previously displayed content, OS app-switcher snapshots or browser authentication caches. No claim of remote wipe. On withdrawal close tabs, remove Home Screen app, clear Safari and installed-app website data and HTTP auth where supported. Do not share devices. Verify cleanup independently.
- Emergency: disable the route, verify no app/asset bytes, revoke the corresponding disposable Supabase user/sign-in and refresh sessions using authorized staging admin controls. Existing access JWTs may remain valid until expiry: record token lifetime and verify direct Auth/PostgREST RLS and expiry separately. Worker ingress is not a Supabase identity binding. Replace the withdrawn tester's digest with a fresh independently random, undistributed credential digest; the current gate requires exactly two distinct hashes. For rotation distribute only approved replacements via encrypted private channels. If both slots are suspect, replace both. Never store or log plaintext/digests, turn shell tracing off, verify secret presence by name only.
- After rotation/rollback, keep route disabled until the effective current secret is reapplied to the approved protected version; do not rely on an older deployment's stored bindings. Confirm only one active deployment version, no previews or other routes, old credential denies for root, manifest, icon, SW, JS, revision, API, HEAD, conditional/range and POST; other/new credential works and still needs app login. Never reactivate an old hash or unwrapped artifact. If unsure, remain withdrawn. A route-disabled rollback is not evidence that old secrets are revoked.
- PDF operations are explicitly disabled before metadata lookup in staging: list empty/disabled, download 404, writes/deletes 503. Rehearse a ready-state fixture, no metadata mutations, then remove fixture; do not create buckets/scanner. Keep production PDF implementation unchanged.

### Physical iPhone acceptance (record iOS version, Safari and standalone separately)

1. Fresh Safari without credentials: confirm challenge, no protected assets or records. Enter authorized disposable Basic credential and sign in to a disposable app account. Verify marker, JS/CSS, manifest, icons, SW registration/update (inspect fixed diagnostics), login/refresh and isolation.
2. Add to Home Screen; cold launch and close/reopen standalone, verify actual challenge, credentials, subresources and SW installation independently. Confirm no assumption that Safari HTTP-auth state transfers.
3. Exercise foreground/background, Back/Forward, offline reopen, reconnect, sign-out and switch between disposable accounts. Old account views, dialogs and journals must not reappear after observed lock; no pending old response may populate the new generation.
4. While one device is open and another offline, withdraw/rotate tester1 and independently revoke its app sessions. Confirm tester2 retained, old credential rejected, offline page contains no records, reconnect stays locked until approved access. Check Safari and Home Screen site data, remove installed app and clear both contexts; document unavoidable already-delivered data/snapshots.
5. Check route disable, no alternate host/preview, authorized protected rollback with current digests, no old credential resurrection, quota and recovery evidence. If standalone fails, no PWA claim; keep beta blocked unless separately approved Safari-only scope.

### Candidate verification
Run existing pinned suite and browser journeys unchanged, plus all three staging regression files, built Worker fixture, all 21 local D1 migrations, dry run and whole-artifact checksum. Verify the original PNG Git blob hashes and exact approved SHA; no synthetic image replacements. Existing application CI does not validate these changes. Before any branch movement verify owner authorization and account $0 spending block/free included usage; use one canonical run and avoid duplicates. Keep PR draft; no merge.
