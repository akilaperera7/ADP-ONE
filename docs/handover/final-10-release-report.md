# Agent 10 — mobile release report (interim, 2026-11-28)

**NO GO for production.** No release approval, deployment, provider changes, or main/develop modifications. This is a live gate register, not an assertion that all nine agents finished.

## Provenance and integration
- Original PR #11: release/mobile-candidate-20261127 at 6832be861308e616ee49a8b55ac0ac4c7cfb86d4, draft into develop at 2c01d993c1d05da91df1a8ed91762d8bfc07fb02.
- Dedicated branch: release/mobile-combined-20261128, created from PR #13 tip 749ec91ff138030160073c803e815bcdafff5423. WebKit script imported unchanged from #17 (blob bd9a1e00066563ba5856376181be482c58200f7e); workflows retargeted for push and incoming PR checks on combined branch. QA integration source revision before report/minutes: 08b0dcbf070819ab2b6a56c9a06645841c7f26bd. Exact final documentation commit will be recorded in the integration PR; never treat this embedded earlier SHA as final HEAD.
- #1–3 and #7–10 are ancestors of original candidate; no replay. #4–6 diverge: older Training/Nutrition patches overlap newer files. Retain candidate source per prior reconciliation; review remaining semantic differences with agents. #12 tooling-only deferred. #13 selected for exact Node 24.22.3, pnpm 11.25.0 and SHA-pinned actions. #14–15 duplicate core CI, no merge. #16 Finance test extension and pause/resume accessible label + conflict guard not integrated yet: no browser run evidence; validate branch first. #17 WebKit QA incorporated by content; original branch and PR retained. No competing UI implementation.

## Evidence and release gates
Statuses: PASS = evidence for exact scope/revision; FAIL = observed failure; NOT RUN = no qualifying evidence; BLOCKED = prerequisite missing. All combined gates start NOT RUN unless fresh evidence for its exact final SHA is attached.

| Gate | Earlier evidence | Combined gate |
| --- | --- | --- |
| Frozen install | PASS, #13 run 46084568293 | NOT RUN |
| Typecheck | PASS, same run | NOT RUN |
| Full regression | PASS 96/96, zero skipped/failed, same run | NOT RUN |
| Production build | PASS, same run | NOT RUN |
| Worker ownership/persistence | PASS, local D1 synthetic, same run | NOT RUN |
| Private files/projects | PASS, local D1/R2 synthetic, same run | NOT RUN |
| Local shell | PASS, same run | NOT RUN |
| WebKit cookie/account isolation | PASS, 5 assertions, #17 run 46084822422 | NOT RUN |
| Full browser journeys including Financials | NOT RUN on current source | NOT RUN |
| Real Supabase sign-in/recovery and existing data integrity | Not covered by local fixtures | BLOCKED: authorized staging/provider evidence |
| Actual screenshot gallery at 390x844, narrow 320px checks | Gallery index says latest captures absent | NOT RUN |
| Figma acceptance against active frames | Historical partial evidence only | NOT RUN |
| Private HTTPS staging | No verified URL/SHA supplied | BLOCKED: Agent 09 hosting/access |
| Physical iPhone Safari and Home Screen | Not covered by WebKit | BLOCKED: private staging and owner device |
| Rollback readiness | Recovery reference exists; deploy/data rollback untested | BLOCKED: hosting and restore rehearsal |

Logs inspected: [#13 run](https://github.com/akilaperera7/ADP-ONE/actions/runs/46084568293), job 140791009506, checkout 0f4b5d4490e60d5910f66e93dfa8e32a95c9be26 (merge 749ec91 into 6832be8). 96 tests, 96 pass, zero fail/skip; HTTP hydration fixture passes. [#17 run](https://github.com/akilaperera7/ADP-ONE/actions/runs/46084822422), job 140791825017, checkout 5defbfbe624b9845d94099eacaac475432b2f79d (merge 8f768d2 into 6832be8): signed-out denial, A create/complete/reload, cross-tab switch and stale-owner delete rejection, B create/reload, switch back to A. Artifact 15238197991 (expires 2026-12-04 UTC) contains synthetic evidence; not full gallery. #14 run 46084867942 and #15 run 46084679674 successful job summaries, redundant; do not count as additional coverage.

## Agent coordination and next integration
01 Home/global, 02 Academics/tasks/habits/focus, 03 Training/Nutrition, 04 Calendar/Settings: prior source exists, fresh sprint acceptance not evidenced; compare exact new heads and approved Figma. 05 Finance #16 pending browser proof. 06 WebKit #17 scoped regression incorporated, full journeys outstanding. 07 local fixture checks pass on earlier merge; real provider and data integrity outstanding. 08 canonical CI incorporated, fresh SHA result required. 09 private HTTPS staging, access and rollback evidence outstanding. Do not claim completion merely from chat. Re-fetch all heads/PRs before every integration; keep previous source revisions, append handovers, avoid applying conflicting global CSS or duplicate workflow changes. Integrate only reviewed source deltas on this combined branch. Re-run full gate at every final HEAD, attach checkout SHA and run links; verify no deployment workflow or protected ref changed. Keep PR #11 draft until owner accepts.

## Owner acceptance on physical iPhone (after private staging is verified)
- Open exact private HTTPS candidate in Safari, confirm unauthorized browser denied, sign in separately to both existing accounts using owner-controlled credentials; do not share passwords. Confirm existing records without modifying them for tests.
- Check Home and icon-only dock, five tabs, Nutrition and Habits access; compare active Figma frames and all card edges/text spacing.
- Verify keyboard, scrolling, safe areas, modal dismissal, light/dark settings, calendar Day/Week/Month and full day timeline; use synthetic accounts for create/edit/delete and persistence in all modules.
- Add to Home Screen, relaunch, background/foreground and offline/reconnect; validate session isolation and notification permissions without claiming unsupported native features.
- Verify backup/export, rollback deployment and compatible data recovery in disposable staging; no destructive live reset. Owner records acceptance and explicit release decision.

**Staging URL: unverified; no deployment made.** Continue from release/mobile-combined-20261128 after checking latest SHA and available agent PRs. Obtain actual logs and screenshot evidence before changing any gate. No production release until explicit approval.

## Concurrent sprint arrivals (rechecked during audit)
- final/04-calendar-settings exists but is identical to original candidate at inspection. No new work claimed.
- final/05-financials-gate is stacked on #16, nine commits ahead. Handover final-05.md reports source/model checks but no full runtime. It adds uncertain-response recovery; review and test the latest stacked branch instead of separately applying #16.
- final/06-webkit-mobile-gate is seven commits ahead, extends #17 with 320/390/402px matrix and navigation checks. Do not overwrite supervisor workflow triggers or reapply base #17; reconcile only incremental test changes after checking run evidence.
- final/09-deployment, draft PR #18, adds revision-stamp build wrapper; mock checks only. See [Agent 09 handover](https://github.com/akilaperera7/ADP-ONE/blob/final/09-deployment/docs/handover/final-09.md). **Release blocker:** Agent 09 source audit reports historical iPhone staging hostname uses synthetic profiles and rejects real Supabase login. Agent 07/10 must verify and fix real-account staging configuration before any real records are exposed; verify original private hosting project and bindings. No deployment performed. Preserve original project, avoid placeholder wrangler config, do not change live migrations. Review wrapper on actual build before integration. Other agent branches/PRs may appear; recheck on continuation.

## Final acceleration checkpoint — issue #35
Prior exact combined SHA 0c83b006895db513207b719123ddd5bdb3ea1cf6 now verified from push jobs: [core CI](https://github.com/akilaperera7/ADP-ONE/actions/runs/46085360791) 96/96, zero failures/skips; frozen install, typecheck, production build, synthetic Worker and private files, shell PASS. [WebKit](https://github.com/akilaperera7/ADP-ONE/actions/runs/46085360781) five cookie and ownership checks PASS; artifact 15238539472. Logs confirm exact SHA. The connector's PR-only run helper omitted these push results; REST Actions runs by head SHA found them.

[Expanded #20 WebKit run](https://github.com/akilaperera7/ADP-ONE/actions/runs/46085365294) failed all three widths. 390px logs show all five cookie checks and navigation/layout checks through Calendar and Home; then Main navigation visibility assertion failed. Agent 06 owns root-cause correction; keep failing evidence, no bypass. Agent 08 owns canonical pipeline; retain exact action/Node/pnpm pins, local-only safety and all real coverage; do not add another permanent workflow. Coordinate #29/#31.

Integrated exact reviewed source snapshots atomically at 23ca914b428007594b45104c1f25d1bab1450c88 (QA candidate, not accepted release): #18 bf43b3872f2bd10500e4755566d5f64657627f1f, #19 b919cf1a696e09b91f2843e62d2f2b915020c5c1 (includes #16), #23 590748ac9d8a95f6ec5ad2123f6de5df482f3ab9. Fourteen files copied by exact blob; destination paths matched original base before integration, no overlap. Source and tests reviewed, not yet executed at combined SHA. All gates for this new source remain NOT RUN except external BLOCKED gates. #22 auth pending complete hosted fixture fix requested by Agent 07; no competing edits. #33 independent visual, #34 independent safety pending. Private staging URL unverified. NO GO. Preserve #11 and production.
