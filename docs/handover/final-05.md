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