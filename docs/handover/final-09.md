# Agent 09 — private mobile deployment handover

Status: PARTIAL — source inspection and exact-revision artifact preparation complete; hosted release BLOCKED. No deployment, database writes, migrations, production changes, new hosting project, or account changes.

## Source and evidence
- Candidate inspected: release/mobile-candidate-20261127 at 6832be861308e616ee49a8b55ac0ac4c7cfb86d4. PR #11 was open/draft targeting develop.
- Deployment branch: final/09-deployment. Code commit a7a61b6940504f8ad6d44671ce86e637ed8c1a9b.
- Existing managed Sites project: .openai/hosting.json (retain existing project identity; DB and BUCKET bindings). Vite compiles Vinext to Worker/assets; build/sites-vite-plugin.ts copies hosting manifest and drizzle migrations into dist/.openai. vite.config.ts uses placeholder local D1 ID and local R2 names: NOT a standalone Cloudflare deploy configuration.
- Prior minutes report HTTP 404 looking up existing Sites project. This chat has no direct Sites/Cloudflare deployment control-plane action; live status not independently confirmed. Do not create a replacement site or run wrangler deploy against the local placeholder.
- Supabase connected Primary account metadata returned one active healthy project named ADP Fitness. Actual hosted project's binding to this account was not established; do not substitute or change provider settings. No database queries or credential retrieval.
- Source auth requires SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, APP_ORIGIN. HTTPS Supabase URL enforced except explicit local QA flag; auth cookies Secure, HttpOnly, SameSite=Lax; JSON auth API private/no-store, Vary Cookie. APP_ORIGIN accepts exact origin as well as request origin; set exact verified HTTPS origin, no wildcard. Check all other runtime variables/bindings using provider metadata, including R2/scanner/push as applicable. Presence/values in hosted deployment NOT VERIFIED. Do not print values or use service-role keys.
- Supabase signup uses provider signup without explicit redirect_to; Site URL and email confirmation/recovery flow need live verification. /callback is also a managed Sites auth path; do not conflate hosting sign-in with Supabase account login.
- **Blocking real-account issue:** lib/fitness/iphone-staging.ts has a hard-coded historical iPhone staging hostname; app/api/auth/route.ts rejects real login/signup there and server-auth.ts substitutes synthetic staging profiles; /api/staging lets authorized visitors choose either test profile. Do not use this fixture gate for real owners or connect this fixture deployment to live records. Agent 07 must coordinate real Supabase login versus isolated QA, disable fixture authentication for the real-account target, and verify trusted hosting headers/owner-specific access. This is NOT fixed in Agent 09's branch to avoid overlapping auth work. A hostname in source is NOT a verified URL.
- PWA: app/layout.tsx references manifest.webmanifest, favicon and apple-touch icon; manifest declares standalone, root scope/start URL, 192/512 PNGs. public/sw.js cache adp-shell-v10 contains only offline page and icon URLs, removes older adp-shell caches, claims clients and uses network-only/no-store for navigation with offline fallback. Excludes API/auth/callback paths; no authenticated response cache in inspected service worker. Actual image dimensions, registration/update flow, delivery headers and iOS behavior NOT RUN. Current offline copy is legacy Fitness branding; defer cosmetic change unless needed for acceptance.
- public/staging-revision.txt was a historical SHA (87dd54149a8fe00e28d1ad4390e6031ed3741c0f), not the candidate. Added a build wrapper that validates the supervisor-supplied full SHA and clean checkout, rejects stale dist, runs the build, validates expected outputs, then stamps dist/client/staging-revision.txt with approved SHA. It never uploads or migrates. Standard pnpm build alone still has historical marker; use wrapper for staging and publish the exact built artifact, not a silently rebuilt source archive.

## Reproducible preparation (POSIX/Linux/macOS; no deploy)
Run from a fresh authenticated checkout after integration approval. Keep original branch and all prior artifacts intact. SHA is the actual approved integrated Git commit, not this agent commit. Do not substitute a SHA from an untested draft.
```sh
git fetch origin release/mobile-candidate-20261127
# Set APPROVED_SHA to the exact full SHA supplied by Agent 10.
test -n "${APPROVED_SHA:?Supervisor approval required}"
git worktree add --detach ../adp-staging-approved "$APPROVED_SHA"
cd ../adp-staging-approved
git rev-parse HEAD
git status --porcelain
node --version  # expected Node 24
pnpm --version  # expected 11.25.0
pnpm install --frozen-lockfile
pnpm exec tsc --noEmit --incremental false
node --test tests/*.test.mjs
node scripts/prepare-private-staging.mjs "$APPROVED_SHA"
node scripts/qa/test-worker.mjs
node scripts/qa/test-project-files.mjs
node scripts/qa/package-shell.mjs
test "$(cat dist/client/staging-revision.txt)" = "$APPROVED_SHA"
```
Run full Agent 06/08 checks and retain exact SHA evidence. If QA creates tracked/untracked files before build, use a clean dedicated worktree instead of deleting work. Review final artifact and archive only intended dist outputs; exclude .env, local D1, personal records, caches, credentials and fixtures. The wrapper requires a fresh dist directory. It has not run against the actual Vinext application in this chat; the POSIX mock test does not verify provider packaging or actual build. Windows not validated. If provider rebuilds instead of accepting built dist, configure an approved SHA-aware build command and repeat verification before publication.

## Private deployment gate and rollback
1. Agent 10 provides approved full SHA, passing test artifacts, and explicit authorization for the existing staging project only. Obtain owner-authorized access to original managed Sites project, not a new project; confirm target name/project ID, previous revision, audience, deployment history and rollback capability. Preserve previous artifact/version ID.
2. Inspect binding metadata and migration history. For synthetic testing, use only already-authorized isolated staging services. For actual daily use, explicitly verify original owner data bindings and permission from both owners; never change live bindings to enable a test. No automatic or unapproved migration: packaged drizzle may be applied by provider, so inspect deploy behavior and current migration state BEFORE publishing. No rollback of schema/data without separate approval.
3. Verify hosting allowlist permits both existing owners, denies an unrelated signed-in visitor and signed-out visitor, including assets and API URLs. Verify exact HTTPS origin, provider callbacks/redirects, no public direct Worker origin bypass. Real-account gate above must be fixed or target verified not to use fixture mode. Check variable names/presence only: no secrets in Git/logs.
4. Use existing managed Sites staging publish action with the approved artifact, private audience and verified bindings. No exact deploy CLI can be supplied until owner recovers provider access and confirms its supported publish interface. Generic wrangler deploy is unsafe here. Do not publish to production. Record provider deployment ID, exact URL, UTC timestamp, private access policy and approved SHA.
5. After deployment check authenticated response /staging-revision.txt equals approved SHA, with no stale cache. Ensure /sw.js revalidates (Cache-Control no-cache or max-age=0), shell navigations and APIs are not publicly cached, hashed assets may be immutable. Check manifest and PNGs served correctly and HTTPS. On iPhone Safari and installed Home Screen PWA: signed-out denial, both real owners' normal login (read-only initial record verification), account switching/negative isolation with disposable synthetic test records only in isolated staging, reload, logout, offline page and reconnection, notifications permission/update behavior. Reopen installed PWA and verify fresh marker and UI. Avoid clearing Safari website data or uninstalling PWA without exporting/preserving unsynced drafts. If stale, check online, reload, close/reopen, and verify SW update plus hosting cache rules; never indiscriminately delete local storage. Record actual results.
6. Rollback only through existing provider's previous private staging artifact/version selection; verify original bindings and access policy unchanged, marker returns prior known SHA. If provider only supports republish, use exact previously accepted SHA and its retained verified artifact; never reset DB or apply down migrations. No provider-specific rollback CLI verified. Local rollback artifact prep uses same worktree/build commands with PREVIOUS_APPROVED_SHA, not git reset on shared branches. If new schema changes are incompatible, stop and seek explicit supervisor/DB approval.

Authenticated hosted smoke check example (run from owner's authorized browser console, not unauthenticated curl; verify response not a sign-in HTML page):
```js
const r = await fetch('/staging-revision.txt', {cache:'no-store', credentials:'same-origin'});
console.log(r.status, (await r.text()).trim());
```
Compare exact 40-character SHA and inspect response headers; do not paste credentials. Unauthenticated check must show denied/redirected access, not a public successful response. Repeat after rollback.

## Checks and unresolved blockers
- PASS: authenticated GitHub read, PR #11 metadata, source inspection, Supabase project listing metadata, script syntax and disposable mock build tests (invalid SHA, wrong SHA, dirty worktree, build failure, stale dist rejection, marker overwrite). Tested script Git blob 0fe6105bcd89ad6f8efcb3d5a012f3361b7eef79 matches GitHub blob exactly. Node v22.16.0 test harness only, not required Node 24 app QA.
- NOT RUN: actual frozen install/build, full Worker tests, actual PWA asset/header checks, hosting access, real callback URLs, runtime variables, storage binding/isolation, hosted smoke tests, physical iPhone, rollback.
- Blockers: no approved integrated SHA from supervisor; no authorized Sites publish/read action here (historical 404); owner must confirm existing staging access policy and live service binding identity; auth fixture issue above; no verified previous deployment or migration state.
- Hosted URL: NOT VERIFIED / NOT DEPLOYED. Hosted revision: UNKNOWN.
- Next: Agent 10 review this branch, coordinate Agent 07 auth and Agent 08 CI checks, integrate only after actual build verification. Recover the original Sites project in owner-authorized environment; publish only after all gates.

## Issue #32 continuation — 28 November 2026
- Checked #18 comments, #32 assignment and #35 supervisor register; combined #21 inspected at 7e3914da472e899b5c4259bed26166af194dfacf. This is a checkpoint, NOT approval. Earlier #18 tip bf43b387 is already copied into combined candidate at 23ca914b; integrate ONLY new delta, not older branch content.
- Agent 07 has claimed #30 and confirmed historical hosted fixture bypass in page, auth and storage routing; do not modify those files here.
- Enhanced prepare-private-staging.mjs (9bb254d255d34fb1a6fc7637273a05204b08fa1d) to validate actual built manifest identity/root scope/standalone, 192/512 declarations, 180/192/512 PNG header and dimensions, nonempty sw/offline/favicon before stamping. This checks headers/metadata, not full PNG decoding or runtime delivery.
- Added tests/private-staging-artifact.test.mjs (fce1f6dd9d85a2283c8ada511aa3170fad4a8dc1): 6/6 PASS, 0 fail/skip, Linux Node 22.16.0, disposable local Git and fake pnpm only. Exact remote blobs match tested local blobs: script 998fb72076344a1194828ecc28a23735a9ebacdb and test 5a4f23d1c46567259bd2b1e45eed56c358f114a7. Covers positive exact SHA, bad SHA, dirty/stale output, failing build, bad icon header, missing offline file. No Windows validation.
- Source PNG headers checked on combined checkpoint: icon-180 180x180, icon-192 192x192, icon-512 512x512. Actual built files and hosted headers still NOT RUN.
- Local execution check: Node v22.16.0, Git 2.47.3, pnpm not installed; git ls-remote failed DNS resolution. Actual full build cannot run here. Agent 08: in canonical Linux CI, replace the ordinary build step (on a fresh clean checkout with no dist) with node scripts/prepare-private-staging.mjs "$(git rev-parse HEAD)" once these two deltas are integrated. This is build-only validation, not publish authorization. Preserve existing Worker/shell/browser checks; verify dist/client/staging-revision.txt matches tested HEAD. No duplicate workflow added.
- Owner recovery actions: (1) open original ADP One Sites creation/hosting workspace in the account that originally created it, not a new app; locate project by the exact ID recorded in .openai/hosting.json; (2) if it cannot be opened or returns 404, confirm correct owner/workspace and restore project access via original account or provider support; do not create substitute; (3) in provider project management, confirm audience/private allowed owners, HTTPS hostname, runtime variable names only, D1/R2 resource identity and previous version/migration state; (4) give Agent 10 the authorized control-plane context and exact verified hostname, nonsecret metadata and rollback version ID. Do not paste tokens, passwords or keys into chat; use provider-managed credentials. If provider exposes no way to share/restore project access, owner must perform publication using that same project after approval or contact provider support. Exact provider UI labels and publish/rollback commands remain unverified; no current Sites tool available here.
- Fetch combined branch before the runbook worktree step: git fetch origin release/mobile-combined-20261128. Use only final approved SHA, not the checkpoint above. Retain old deployment and data.
- HTTPS private gate, callbacks, live env presence, storage isolation, smoke tests, cache revalidation and rollback remain BLOCKED pending authorized existing hosting access and approved integrated SHA. No URL verified, no deployment or data writes.
