# Agent 05 — Financials release gate (2026-11-28)

Status: PARTIAL / runtime release gate NOT RUN; do not deploy or merge main.
Candidate base: 6832be861308e616ee49a8b55ac0ac4c7cfb86d4 (PR #11).
Parent: PR #16, qa/mobile-finance-journey-20261128 at eac42d65d2d39b3b6a4c700a60d3ff20bbefdf2e. PR #16 was open/draft/mergeable; head workflow query returned no runs; no discussion comments at inspection.
Follow-up branch: final/05-financials-gate. App correction 49073d21d639a1cb9e359e77817a655408e6feee; browser additions 46e231ff128cb347db7213fba2b77ab7ee848ae9. This file records the implementation revision; subsequent documentation commits do not change app/test logic.

## Corrections
- finance-v2.tsx: treat a POST without confirmed authoritative success (transport failure, malformed response, 5xx or revision conflict) as uncertain. Disable repeat writes, require discard/reload; explicit non-409 4xx remains correctable. No changes to backend, schema, styling, accounts or production.
- scripts/qa/browser-journeys.mjs: extend existing --finance-only mode, not a duplicate pipeline. Assert current and prior month insights, category spending and transfer exclusion; inject a dropped successful POST response from disposable local Worker, assert exactly one committed cent expense, locked Save, recovery by reload and correct balance. Two additional captures requested (12 total including prior PR); none captured here.

## Evidence and results
Extracted reviewed financeTotals function from GitHub at implementation revision, stripped its TS parameter annotations, executed in V8 with synthetic fixture (not whole app). Seven exact checks PASS (all cents):
| Stage | Cash | Bank | Spent | Income | Committed | Safe |
|---|---:|---:|---:|---:|---:|---:|
| Opening |10000|20000|0|0|0|30000|
| Expense/income/transfer |11250|22500|1250|5000|0|28750|
| Edit expense |11000|22500|1500|5000|0|28500|
| Delete expense |12500|22500|0|5000|0|30000|
| Unposted bill |12500|22500|0|5000|2000|28000|
| Posted bill |12500|20500|2000|5000|0|28000|
| Budget 31000 + one-cent expense |12500|20499|2001|5000|0|28999|

Extracted financeInsights/financeInsightMonths from same revision (stripped type syntax) PASS: spent 2000, income 5000, remaining 29000, category usage 2000 including case/space normalization; previous month no entries, 31 days. Extracted recurringEligible/advanceMonthly/markRecurringPaid/applyGoalContribution PASS: 2024-01-31 to leap-day to 2024-03-31, duplicate and future rejection, contribution 2000 to 5000 with no ledger change, over-contribution rejected. Browser script syntax PASS: parsed complete script in V8 async wrapper after removal of static import declarations; no execution. No pinned runtime claims.

| Release scope | Model/source evidence | Full runtime |
|---|---|---|
| 0/1/multiple accounts | Existing browser assertions reviewed | NOT RUN |
| Income, expense, transfers, balances | Extracted totals PASS | NOT RUN |
| Transaction edit/delete | Extracted totals PASS; UI assertions | NOT RUN |
| Monthly/category budgets | Extracted totals and insights PASS | NOT RUN |
| Recurring rollover/duplicate | Extracted workflows PASS | NOT RUN |
| Savings/debt | Extracted contribution PASS; debt UI assertions | NOT RUN |
| Spending analytics | Extracted insights PASS; new browser assertions | NOT RUN |
| Persistence and isolation | Existing fixture assertions reviewed | NOT RUN |
| Currency/rounding/validation | Integer-cent totals PASS, browser validation assertions | NOT RUN |
| Failed request and stale revision | Source correction and assertions, syntax PASS | NOT RUN |
| Mobile layout, forms, charts, keyboard, visual reference | Source and registered Figma IDs reviewed only | NOT RUN |

Blocker: private git ls-remote failed DNS resolution; container Node 22.16.0, pnpm not installed, repository requires Node 24/pnpm 11.25.0. No installed app or browser evidence. No private financial data accessed. Figma visual comparison and real iPhone Safari NOT RUN. No schema/hosting changes. Smart manual tracking retained; no bank sync.

## Integration
Review the stacked changes after PR #16. Do not replay #16 as a second implementation. Coordinate with Agent 06/08 to execute the existing journey as part of the one authoritative pipeline:
```sh
pnpm install --frozen-lockfile
pnpm exec tsc --noEmit --incremental false
node --test tests/*.test.mjs
pnpm run build
node scripts/qa/browser-journeys.mjs --finance-only
```
Use documented local disposable Worker only, set ADP_PLAYWRIGHT, ADP_BROWSER and ADP_EVIDENCE as required. Review 390x844 and full captures against Figma 3:263, 16:1602, 93:3476, 10:1522, 10:1139, 3:403, 3:454, 21:1926, 21:2003. Verify keyboard on actual iPhone. Keep gate open until all required runtime results are verified on integrated candidate.

## Issue #28 continuation — 28 November 2026
- Read assigned issue #28, PR #21 and latest minutes; confirmed combined 23ca914b428007594b45104c1f25d1bab1450c88 already contains prior #19 source and test blobs. Latest observed combined head 7e3914da472e899b5c4259bed26166af194dfacf. Do not reapply old #16/#19 changes.
- Historical [CI run 46085351545](https://github.com/akilaperera7/ADP-ONE/actions/runs/46085351545), checked merge 96f5784, job 140793560373: pinned install, typecheck, Node regression, build, synthetic Worker finance/CAS/owner checks and WebKit PASS. General Chromium FAIL at course dock selector (script line 154); dedicated finance step not reached. Not proof of current candidate. Requested independent Finance CI step from Agent 08 in #31/#21; draft #38 now includes independent Finance execution, no runs returned for its inspected head 82cee3675f855918f570183cdf3ee23544d903a0.
- New app fix b1f67aaf2c462635235dd50e260de4bf3006bb3e: Finance API generic catch returns 400 (same status as schema failure); client must not treat 400 as definitive rejection. Require reload for ambiguous post failure, accept successful document only at expected revision +1; explicit 401/403/428 remain definitive rejection. No backend/auth/shared UI changes.
- Test commit 3b8379a08cda8f7e346fd923b83da652e818378f extends finance-only harness with synthetic ambiguous 400 and wrong-revision success after real fixture Worker commits. Assert blocked retry, one record, revision increment, reload, balances 12500/20498 then 12500/20497 cents. Adds one capture (13 requested total).
- PASS 7/7 focused extracted save-function tests using mock fetch/schema/state (V8, TS annotations removed from exact fetched app blob c954a4a3b08cbf90ba249755829d336d81bae36b): expected revision success; ambiguous 400; wrong revision 200; network drop; 409; explicit 401; local validation. Asserted only one outbound write after blocked retry, no confirmed state update and write lock released for failures. Browser script parsed before commit; runtime NOT RUN.
- Rechecked local environment: git ls-remote fails DNS, Node v22.16.0, pnpm unavailable. Full browser/actual screenshots/Figma acceptance NOT RUN; exact final combined CI pending. No production access or merge. Issue #28 remains open.
- Supervisor: integrate only app/test deltas since b919cf1a696e09b91f2843e62d2f2b915020c5c1; reconcile shared browser script with Agent 02/04/06 changes and handover append. Agent 08 run independent Finance step on exact integrated SHA and preserve artifacts.

## Final pre-03:00 sprint / Work handover
- Assigned instruction: [issue #28 comment 7230818236](https://github.com/akilaperera7/ADP-ONE/issues/28#issuecomment-7230818236). Prior own head a80ba39ff89aab282ea089787353e5382b224c58. Combined #21 head at start 7e3914da472e899b5c4259bed26166af194dfacf; latest observed e128d62a59e6f376519001fb21253f20a8c05e81. No writes to combined.
- Actual [run 46086066966](https://github.com/akilaperera7/ADP-ONE/actions/runs/46086066966/job/140795796522), checkout 0c7669f9d9433abfa00241f2a70c01d1bc28611a. Finance browser step PASS onboarding, validation, income/expense/transfer, exact balances, edit/cancel/delete, reload and fixture owner isolation; FAIL monthly budget Save at verifyFinance:206/saveTx:120 (visible/enabled/stable but outside viewport after scrolling); subsequent extended tests NOT RUN. Core pinned install/typecheck/regression/build/Worker PASS on that checkout only.
- Downloaded [artifact 15238933940](https://github.com/akilaperera7/ADP-ONE/actions/runs/46086066966/artifacts/15238933940), revision.txt matched checkout. Inspected finance/finance-transfer-editor-390x844.png: full-screen editor visibly shifted about 195px left and 422px up (consistent with residual centered translation), right/bottom of editor only at midpoint of viewport; no budget failure screenshot exists. Five synthetic Finance states captured, not acceptance. Actual cause in compiled CSS not independently proven; source gives mobile full-screen dialog both fixed inset 0 and generic centering translation classes.
- Fix commit 9c99ef34afa4cff4614d30cb4a6c2ee5e30cf71d: common.tsx selects existing responsive-sheet placement ONLY for detail=finance. This omits base top/left 50% and negative translate utilities on mobile; existing full-screen CSS supplies bounds. Desktop md centered utilities and all non-Finance/confirmation behavior retained. No shared stylesheet changes. Coordinated #25/#26/#31 via comments.
- Test commit 8f53a5fe534149a8b032231cd311c32546bbde05: assert actual editor rectangle fits viewport before normal Save click, capture diagnostic geometry and screenshot on bounds failure and Save screenshot on click failure; capture budget editor. No force-click, selector relaxation, assertion removal, or timeout increase. Preserve latest ambiguous-response tests and expected revision guard.
- PASS local Chromium 144.0.7559.96 reduced geometry stress fixture: old residual translation simulated by high-priority utility rule shifts box; responsive placement removes it; 320/390/402 x 844, short and long scrollable forms (6 normal touch Save taps) plus desktop centered fixture (1), all PASS. Fixture manually assembled from relevant layout rules, not built app, not a reproduction of actual compiled cascade or Radix runtime. PASS syntax parse of freshly fetched committed journey and source markers. Exact common blob d07ee0c3093a0ef09eca482b11da598df7cfe7c3, journey cbfede6f9adb47551890a54ba2a18da1d38dd4f0, Finance c954a4a3b08cbf90ba249755829d336d81bae36b.
- Full dedicated post-fix journey/build/physical device NOT RUN: local git ls-remote again DNS failed; pnpm absent; Node 22.16.0 differs from pinned Node 24.22.3. Local Chromium available but no authorized checkout/built app. No workflow dispatch action available through connector; do not rerun old SHA as evidence.
- Work next: Agent 10 integrate only missing deltas from #19 (check content before cherry-pick), especially common.tsx finance-only conditional and verifyFinance-only geometry additions; preserve Agent 02/03/04/06 shared script changes. Ensure b1f67aa and 3b8379a are included exactly once. Use Agent 08 canonical #38 workflow on exact integrated SHA; dedicated Finance step must pass all cases independently. Inspect budget, transfer, failed-save geometry, recurring, goal/debt, analytics, and response recovery captures; if displacement persists inspect computed transform/translate/containing block and fix without forced clicks. Physical Safari keyboard/scroll and Figma comparison remain required. Stop normal-chat writes after handover. No main/production, live records, credentials or schema changes. Issue #28 remains open, NO GO until runtime verification.

