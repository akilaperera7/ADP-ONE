# Final pre-03:00 checkpoint — Agent 08 / #31

Scope: CI and narrow test entrypoint wiring only on existing PR #38, parent ea4f783b64a044f19a5db09cb28f8779b742697e. No module application source copied/changed; Agent 10 owns integration. Latest instructions: issue #31 comment 7230819359. Keep single `.github/workflows/mobile-release-verification.yml`; standalone WebKit YAML remains deleted.

Actual prior #38 run [46086066966](https://github.com/akilaperera7/ADP-ONE/actions/runs/46086066966), job 140795796522, exact checkout 0c7669f9d9433abfa00241f2a70c01d1bc28611a: frozen installation, typecheck, 107/107 regression (0 failures), production build, Worker, private files, shell and independent Nutrition PASS. Default Chromium FAIL at course Details missing dock (line 487), Finance FAIL Save outside viewport (line 206/saveTx line 120), WebKit matrix FAIL due obsolete dock assertion; [artifact 15238933940](https://github.com/akilaperera7/ADP-ONE/actions/runs/46086066966/artifacts/15238933940). These are prior tested revisions, not current green release.

New mandatory independent stages: Training-only (#39), Calendar/Settings local Worker and browser (#23), clean revision-stamped build/PWA asset verification (#18), latest #20 WebKit matrix. Browser stages run after successful runtime setup even if another browser/fixture fails; no continue-on-error; pipefail preserves failures. Stamp copied into evidence and compared to checkout SHA. Only synthetic captures/logs, no dist upload or deployment. Exact imported blobs:
- #18 13f80eab4d06752f221202d3497b2e31188483dc — `scripts/prepare-private-staging.mjs` blob `998fb72076344a1194828ecc28a23735a9ebacdb`
- #18 13f80eab4d06752f221202d3497b2e31188483dc — `tests/private-staging-artifact.test.mjs` blob `5a4f23d1c46567259bd2b1e45eed56c358f114a7`
- #20 3df5df6e66d8733d7aaea1772ac275b0af641aad — `scripts/qa/webkit-account-cookie.py` blob `2fabffea29810c77b9f94dcc7aa7976c60ad1a83`
- #23 4284d05d095454d5e0f25ef0f9d570da4e140f71 — `scripts/qa/agent04-calendar-settings.mjs` blob `bf5a44a7d2f92a519dec9d87c4a519bb1d3d6221`
- #23 4284d05d095454d5e0f25ef0f9d570da4e140f71 — `scripts/qa/calendar-settings-browser.mjs` blob `d03501717ffa2344ceb37590b65a733016b8643b`
- #39 a0b7a9da322703d20d8d7f0fa6e1a967f1f0e161 — `scripts/qa/training-journey.mjs` blob `b067774504892c90555116e49f4dc80f197274d9`

Shared harness imports two modules and dispatches --training-only / --calendar-settings-only; default/Finance/Nutrition bodies unchanged from parent. Reconcile these small imports/dispatch blocks with newest Agent 02 default, Agent 05 Finance, and Agent 03 Training changes; do not overwrite their newer work. #39/#23 application fixes and #22 auth must be integrated by supervisor; new fixture tests may fail before those are present. New #20 Settings dockless correction may land after this snapshot: preserve newest independently reviewed script. Do not reintroduce its standalone workflow.

Work handover: inspect latest #38 run and exact checkout/logs/artifacts before integration; merge source changes by content, run canonical workflow against final exact combined push SHA, check all browser steps and all three widths. Report actual failures to owners; do not force-click or weaken assertions. Private HTTPS, real auth, existing records, Figma and physical iPhone remain separate gates. New execution NOT RUN at commit preparation. No production, main, credentials, real records or branch protection changes.

## Prior handover history

# Agent 08 — Issue #31 continuation (supersedes canonical selection below)

- Supervisor #35 / integration #21 selected the existing #13 workflow path. Accepted: preserve `.github/workflows/mobile-release-verification.yml` and transplant useful #14/#15 improvements; remove separate `.github/workflows/webkit-account-isolation.yml` only on this replacement branch. Do not merge #14 or #15. Branch `final/08-canonical-ci` based on combined SHA `23ca914b428007594b45104c1f25d1bab1450c88`; combined already contains dedicated Finance mode from #19, Calendar/Settings fixes and staging wrapper. This branch replaces existing CI, not a competing permanent workflow.
- Workflow source commit `be11126e49616b1356d0a7004e5871cacfede201` (blob `f8b15e31379b4492632f0570e9829dfab509196d`). Pins Node 24.22.3, pnpm 11.25.0, action SHAs, isolated Playwright 1.51.0, frozen install, full tests/build and synthetic Worker/file checks. Independent Chromium default, Nutrition, Finance steps continue even after an earlier browser assertion fails, without suppressing job failure. Finance mode required; WebKit requires matrix script and runs widths 320/390/402 with fresh disposable Worker per width, all failures retained. One artifact contains exact revision, toolchain, synthetic logs and captures. No deploy/secrets/real records.
- Reused Agent 06 #20 exact script blob `cf667c198a75e026e3343a0e5ebb615715a5e6e7` (source head c5daba927291c8b187c5455811a9d0a914cf7e5c). Agent 06 owns corrections; if a newer revision exists, preserve it at integration. Do not reapply standalone WebKit YAML.
- #14 [run 46085351545](https://github.com/akilaperera7/ADP-ONE/actions/runs/46085351545), job 140793560373, checkout `96f57844bc939a1b3740def50a15fb645abfcc96`: frozen install/typecheck/96 tests (96 pass, 0 fail)/build/Worker/file/shell PASS; Chromium default FAIL: line 154 attempts absent Main navigation on course detail; WebKit original 5 checks PASS. [Artifact](https://github.com/akilaperera7/ADP-ONE/actions/runs/46085351545/artifacts/15238259691). Separate Nutrition/Finance NOT RUN on that revision because default failed first.
- #20 [matrix run 46085365294](https://github.com/akilaperera7/ADP-ONE/actions/runs/46085365294): all 320/390/402 jobs FAIL at nutrition-entry capture, which requires Main navigation on a dockless screen. Earlier home/tracker/academics/finance/training/calendar layout checks PASS in each job. Agent 06 owns test contract correction. Agent 02/05 own reconciliation of shared Chromium script and dockless course navigation; preserve dirty-note guard and data assertions. No bypass or weakened assertion applied by Agent 08.
- Combined exact SHA `23ca914b428007594b45104c1f25d1bab1450c88` push results not exposed by PR-only connector query (no returned runs); NOT VERIFIED, not a pass. New replacement PR execution pending; exact latest combined branch push verification remains supervisor gate. No branch protection or production changes.

## Earlier evidence and historical decisions (retained)

# Agent 08 — canonical release CI handover

Date: 2026-11-28 (Europe/Rome). Status: implementation complete on draft PR #14; consolidated run not yet verified; release blocked pending exact combined candidate and other gates.

## Canonical selection and scope

- Candidate baseline: `6832be861308e616ee49a8b55ac0ac4c7cfb86d4` (PR #11).
- Retain [draft PR #14](https://github.com/akilaperera7/ADP-ONE/pull/14), branch `qa/mobile-release-ci-20261128`, workflow `.github/workflows/mobile-release-checks.yml`. Consolidated workflow commit `d2fdfc50588a1678abc29277f84a36c0a9885c40`; workflow blob `66e78b75095f363c3e62033e4342420ee77f089f`.
- PR #13 supplies exact Node and action SHA pins; #15 supplies local-only Wrangler safeguards. Core steps overlap completely. Recommend Agent 10 supersede #13 and #15 after reviewing and integrating #14; neither was closed or merged.
- Agent 06's PR #17 has the independently verified WebKit cookie test. Copied its exact script blob `bd9a1e00066563ba5856376181be482c58200f7e` in commit `af9fd3b62138e2bd9a3938aa19c3c73d851d05d5`. Retain the script and evidence; do NOT land its separate workflow if #14 is integrated. Preserve all concurrent Agent 06 changes by review. Agent 05's #16 dedicated Financials journey must be integrated before final candidate acceptance; canonical CI runs it if present, and fails candidate push/develop-target PR if missing.
- No application, migration, production config, deployment, secret or real user data changes. Read-only checkout token, no secrets referenced, synthetic local Worker with outbound fixture guard, browser requests restricted by existing scripts. Node 24 is documented; exact observed 24.22.3 is selected for reproducibility, pnpm 11.25.0 matches packageManager. Browser packages pinned at 1.51.0 in disposable temporary installs (not a fully locked browser dependency graph).
- A failure exits nonzero; pipefail preserves regression/Worker failures through tee. Browser failure cannot be silently accepted; WebKit still runs after failed Chromium when runtime installed. Evidence upload always attempted; artifacts are synthetic, revision-tagged and retained 7 days. No automatic deployment. Agent 10/owner must enforce the check as required or explicitly gate release; branch protection was not changed.

## Actual historic evidence (not certification of newer revisions)

| PR / run | Checkout revision from actual log | Result | Artifacts |
|---|---|---|---|
| #13 [46084568293](https://github.com/akilaperera7/ADP-ONE/actions/runs/46084568293) | 0f4b5d4490e60d5910f66e93dfa8e32a95c9be26 | PASS 96/96; frozen install, typecheck, build, Worker/file/shell | none |
| #14 [46084867942](https://github.com/akilaperera7/ADP-ONE/actions/runs/46084867942) | fcdeaa4b0254e5a44795a41de88f06e657436529 | PASS 96/96, 0 fail; all core steps | none |
| #15 [46084679674](https://github.com/akilaperera7/ADP-ONE/actions/runs/46084679674) | d3fa79209ca11d58abab1a9b7c33f5152c205c4e | PASS 96/96; all core steps | none |
| #17 [46084822422](https://github.com/akilaperera7/ADP-ONE/actions/runs/46084822422) | 5defbfbe624b9845d94099eacaac475432b2f79d | PASS 5 real-cookie synthetic assertions; signed-out denied, A/B separate, stale delete rejected, persistence | [webkit-account-evidence](https://github.com/akilaperera7/ADP-ONE/actions/runs/46084822422/artifacts/15238197991), expires Dec 4 |
| #14 consolidated [46085291253](https://github.com/akilaperera7/ADP-ONE/actions/runs/46085291253) | expected PR synthetic merge 9aa3b7ed15461525e4479732dadc0db960712cd2; actual checkout not yet observed | NOT RUN / pending at inspection | not yet verified |

Older #14 push [46084649233](https://github.com/akilaperera7/ADP-ONE/actions/runs/46084649233) and PR [46084661156](https://github.com/akilaperera7/ADP-ONE/actions/runs/46084661156) also had successful job conclusions; historical minutes record their exact revisions. No artifacts. Job logs substantiate synthetic course/finance document version conflicts, fitness write ownership, hydration restore/undo/deduplication, project restore and private file digest/scan/ownership/deletion checks. Real provider isolation remains separate.

## Reproduce (disposable checkout only)
```sh
git rev-parse HEAD
node --version # v24.22.3
npm install --global pnpm@11.25.0
pnpm install --frozen-lockfile
pnpm exec tsc --noEmit --incremental false
node --test tests/*.test.mjs
pnpm run build
node scripts/qa/test-worker.mjs
node scripts/qa/test-project-files.mjs
node scripts/qa/package-shell.mjs
```

See canonical YAML for exact browser install, loopback-only preview, Chromium 390x844 default/nutrition/finance modes and WebKit cookie test commands. For GitHub CLI, after supervisor integrates canonical workflow, push the combined release branch and use `gh run list --branch release/mobile-candidate-20261127 --workflow mobile-release-checks.yml`, `gh run view RUN_ID --log` and `gh run download RUN_ID`. Match checkout revision in logs and revision.txt to Agent 10's exact combined SHA; PR merge SHA differs from branch SHA. Do not release based on historical or canceled runs.

## Outstanding gates

- Consolidated browser/core run on updated #14: NOT RUN (pending when inspected).
- Agent 10 exact combined candidate not yet supplied; final revision checks NOT RUN.
- Dedicated Financials browser test #16, full Chromium journeys, new artifacts and physical iPhone Safari acceptance not yet verified by Agent 08. No production account access, private HTTPS verification or deployment. No failed historical core or WebKit checks observed; later failures unknown.
- Supervisor: land only one CI workflow; preserve append-only minutes and independently review overlapping scripts. Require a completed successful canonical run at exact final candidate SHA and physical/device/live-provider acceptance before release.
