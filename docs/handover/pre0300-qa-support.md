# Pre-03:00 QA support handover — hosted auth integration
Scope: independent support to #35/#31 (this chat originated QA PR #13; numbered module owners are separate). Agent 10 remains sole combined writer until Work takeover. No merge or deployment.
 
## Exact changes
- Base combined #21 7e3914da472e899b5c4259bed26166af194dfacf. Verified original candidate-to-combined compare: zero overlap with seven #22 source files; original #22 source/test blobs copied atomically in f1d259d2a4ca9cc9934c5665ed100a0cf5ff34de. Nine paths total, includes final-07 handover, excludes minutes to avoid overwriting append-only entries. This is a review snapshot, not a second auth implementation.
- 4663ff7dc4913fa2dffc341839f8d0734411a270: Chromium script uses intercepted HTTPS localhost, not adp.test; both direct dispatchFetch and route interception use the same origin. With #22, non-loopback fixture authentication correctly fails closed. New origin preserves secure context and local-only provider constraints.
- 7bcd7911006a9b9a81592baaf227de6efc4e295a: new regression reads actual Chromium harness origin, calls authConfig with Request, asserts local auth succeeds with fixture config and nonloopback adp.test remains denied. No weakening production auth.
- During integration of #19/#37/#39 shared browser-journeys.mjs, retain just the origin/comment delta, not this older full script. Keep #22 tests plus new test; do not apply #22 twice. Preserve original #22 minutes from its branch separately.
- Reported to #21, #35, #31 and #30; follow existing canonical #38 workflow and newer #20 matrix, no added workflow.
 
## Actual evidence
- Direct GitHub job inspection: combined run 46085982991 success (107/107 reported in independent handover), WebKit run 46085983005 success (5/5 reported); these predate auth integration.
- Canonical candidate #38 run 46086066966: default Chromium FAIL, Nutrition PASS, Finance FAIL, WebKit FAIL; extended #20 run 46086094010 all three widths FAIL. Do not suppress. Supervisor sprint instructions describe failure points (course dock assumption, finance Save outside viewport, Settings dock assertion). Those owners are addressing them.
- #22 24/24 focused tests reported in final-07 handover on exact source blobs; new integration regression and full pinned CI not yet executed at time of this commit. Review branch may be used for a non-deploying isolated CI run; it is not final combined source.
 
## Work next
1. Refresh #21 and all agent tips; integrate #22 first if absent, or verify exact auth changes already present. Apply only the novel origin/regression delta to the reconciled harness. Do not replace latest module journey edits. Review auth guard for actual hosted runtime, not only synthetic.
2. Integrate #19/#23/#18 remaining deltas, #36/#37/#39/#38/#20 with shared-file conflict resolution. Preserve Training/Calendar/revision-stamped build gates, full independent evidence. Keep #11 draft and use canonical CI on exact final SHA. Reconcile append-only minutes and independent #11/#12 reviewer reports.
3. NO GO until current full automated/browser gates, real private HTTPS with isolated bindings, genuine two-account authentication, preservation of records, backup/rollback and owner device acceptance pass. No real data, credentials, protected refs or provider config changed.
