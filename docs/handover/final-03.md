# Agent 03 — Training and Nutrition finalization (2026-11-28)

Assignment: #26; integration #21 (supersedes original target #11). Initial candidate 6832be861308e616ee49a8b55ac0ac4c7cfb86d4; branch fast-forwarded with expected SHA to combined base 23ca914b428007594b45104c1f25d1bab1450c88 before edits. No historical patches replayed. Source correction 9ffa652c76c2aef19e4788680f98ed3d75f59f43; browser helper 6a7fdc648cc487c043c736ce77b113444b6d0183; harness integration 5f5f25b14d67e5febd435b1fd806f1d69bdea170. Documentation tip is the subsequent commit, not an application revision.

## Implemented
- WorkoutView: a restored invalid optional RPE/RIR value used to block completion while its toggle reset to hidden on reload. Show optional effort controls whenever any corresponding raw input is invalid, allowing correction without hunting for a toggle. Keep normal toggle behavior otherwise. Prevent expired rest timer mutation or rest adjustments on conflicted/completed sessions; reset finishing UI in finally. No change to journal namespace, validation rules, data schemas, transport or stored values.
- New scripts/qa/training-journey.mjs: mounted UI lifecycle against disposable Worker fixtures; routine creation, start, set inputs, rest, invalid RPE reload/correction, save, actual stored completed set and volume inputs, history, six progress ranges, profile isolation, cancellation, 390x844/full captures. Wired into the existing scripts/qa/browser-journeys.mjs as --training-only; existing Finance and Nutrition paths unchanged. Coordinate this small shared harness delta with agents 06/08. No new workflow.
- Candidate content inspection: #3 diary immediate landing and synthetic meal/hydration coverage retained; #4 macro rings, compact paired Hydration/Micronutrients and dockless diary substantially retained (later owner decisions supersede older card ordering); #5 progress volume/trend/muscle hierarchy and real calculations retained; #6 dashboard/workout/completion changes integrated. No additional speculative CSS or nutrition data changes.

## Figma read-only review
All seven requested nodes returned actual Figma PNGs through authorized connected account: 10:1211, 72:2998, 133:4234, 7:908, 7:967, 20:1839 (390x844), 133:4267 (350x170). Primary connection lacked editor access; alternate connection succeeded. These are reference images only, not app renders. Source-level matches include progress metric/trend/muscle ordering, dockless diary landing/daily totals, macro rings, Training-only violet art, workout set/rest actions and completion summary. Known intentional differences: keep all six ranges, real completed-session counts/streak weeks, previous-set column and save/retry status; retain paired hydration/micronutrients and merged daily summary per latest preference rather than older separate daily-goal frame; completion includes real reps and saved exercise notes, no unsupported session-level note editor or invented personal record. Current effective geometry, gradient, typography, asset equivalence, keyboard and Safari require actual capture review. No owner acceptance inferred.

## Evidence / release gate
| Check | Result |
|---|---|
| GitHub branch and source commit | PASS (remote writes acknowledged) |
| Historical PR #3 nutrition/meal/hydration evidence | Historical only; not current run |
| Current pinned build, TypeScript, Node tests, Worker checks | NOT RUN in this chat |
| Training and Nutrition synthetic browser journeys | NOT RUN in this chat |
| Figma reference retrieval | PASS (seven reference nodes) |
| Current actual-app screenshots and matched comparisons | NOT RUN; no app screenshots produced |
| Physical iPhone / real account isolation / hosted persistence | NOT RUN; not authorized for live data testing |

Execution blocker: local Node v22.16.0 instead of pinned Node 24; pnpm not installed; private git ls-remote fails DNS (github.com). GitHub connector permits scoped source writes but not local dependency installation or browser execution. Existing combined CI is the authoritative build/Node gate; agent 06/08 should run this added browser mode using existing authorized checkout and record exact SHA and artifacts. Do not count prior green runs as evidence for this change.

Reproduction on disposable checkout of this branch:
```sh
pnpm install --frozen-lockfile
pnpm exec tsc --noEmit --incremental false
node --test tests/*.test.mjs
pnpm run build
node scripts/qa/browser-journeys.mjs --training-only
node scripts/qa/browser-journeys.mjs --nutrition-only
```
Use existing ADP_PLAYWRIGHT and ADP_BROWSER setup for Chromium, separate ADP_EVIDENCE directories for each run; inspect capture-index.json and compare screenshots with Figma. Existing capture helper checks horizontal overflow at 390x844. Also verify 320px, WebKit/iPhone, lost workout response retry, settings sheet and notes, account switching during pending saves; new Training journey does not simulate dropped workout response or exercise selection/settings editing. No production/deployment, schema, credentials, or real account data changed. Issue remains open until accepted.

## Final pre-03:00 sprint / ChatGPT Work handover
Latest #26 instructions: isolate Training delta, preserve Finance/default/Nutrition paths, coordinate dedicated run with #31, report #21/#35. Source commit 9ffa652c76c2aef19e4788680f98ed3d75f59f43 unchanged. Training-only module originally 6a7fdc648cc487c043c736ce77b113444b6d0183, follow-up 524734c7b794a4738320c814075481fc322c966f selects exact seeded plan by its route, uses explicit custom checkbox action/state, waits for confirmed initial active revision, and asserts the completed ID equals the original active ID. Harness wiring isolated at 5f5f25b14d67e5febd435b1fd806f1d69bdea170; do not replace a newer combined harness wholesale.

Actual checks on remote blobs cd87761c07b7bc9ecf9a5cde1a998c40b409f5bf (harness) and b067774504892c90555116e49f4dc80f197274d9 (module): V8 parse PASS for each after removing imports/export wrapper; mocked dispatch 4/4 PASS (Training, Finance, Nutrition, default); stripping exactly the new import and Training mode branch yields byte-identical combined harness a5c98d72c31a304899c0e812d4053b617f530a1a. These are syntax/dispatch checks, not Chromium/Worker execution. No new Nutrition source edits; supervisor reports Nutrition CI passed separately. Local git ls-remote retry failed DNS, Node 22.16.0 and pnpm unavailable; no PR-triggered workflow runs returned for 524734c7. Pinned build, browser/Worker lifecycle and current screenshots NOT RUN. 

Integration: source/helper commits 9ffa652c, 6a7fdc64, 524734c7 can be reviewed independently of shared harness 5f5f25b1; preserve all concurrent minutes. Run dedicated Training-only on integrated exact SHA through Agent 08's existing canonical CI, then check actual screenshots and failed assertions; no duplicate permanent workflow. Keep #26 open. No competing writes to combined, production, main, credentials or real records. Stop Agent 03 writes after this handover.
