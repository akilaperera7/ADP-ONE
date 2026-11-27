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
