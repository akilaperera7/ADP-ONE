# Agent 06 — mobile WebKit release gate
Date: 2026-11-28 Europe/Rome. Status: PARTIAL — not release acceptance.

## Proven baseline
Candidate 6832be861308e616ee49a8b55ac0ac4c7cfb86d4; PR #17 head 8f768d24796ca17305742b769a14bb9f413c81a2. GitHub Actions run [46084822422](https://github.com/akilaperera7/ADP-ONE/actions/runs/46084822422), job 140791825017, completed successfully. Logs independently read:
```
PASS: Signed-out fitness request denied
PASS: Account A: create, complete, reload and persisted record
PASS: Cross-tab switch hides A records; stale-owner delete rejected
PASS: Account B: create and reload independent record
PASS: Switch back restores A and confirms stale delete did not change A
```
WebKit 18.4 build 2140 / Python Playwright 1.51.0, Ubuntu 24.04, 390×844 CSS viewport, touch/mobile emulation, blocked service workers, disposable local Worker/D1. Syntax and nonloopback guard succeeded. [Artifact 15238197991](https://github.com/akilaperera7/ADP-ONE/actions/runs/46084822422/artifacts/15238197991), 343637 bytes, expires Dec 4 2026 23:53 UTC; archive metadata verified, images not independently inspected. Not actual Supabase login or physical Safari.

## Extension
Stacked branch final/06-webkit-mobile-gate from #17. Script commit ab9cb34465e822c556fca3aa0ddb60938d7725c6; workflow commit fdfa3ab1fffbe242cad352bcdab3ec8594a9bfd7. No app, storage, schema, Figma or deployment changes. Existing script now accepts 320/390/402 widths (height 844); real-cookie task journey at each width followed by touch navigation, visible screen markers, layout width, dock bounds and 44px target checks, Home links, Tasks/Habits tabs, Calendar modes, Settings, browser back, page exception assertion, console collection, failure captures and metrics. The existing CI workflow runs a matrix with separate screenshots/logs/artifact per width. No parallel permanent CI pipeline: Agent 08 should fold this job into authoritative release workflow (#14); coordination comments posted on #14 and #17. Keep stack together; merge #17 before follow-up or integrate both commits as one reviewed unit.

## Reproduction / evidence
Use only disposable checkout, Node 24.22.3, pnpm 11.25.0, pinned Playwright 1.51.0. Run:
```sh
pnpm install --frozen-lockfile
pnpm run build
node scripts/qa/package-shell.mjs
python3 -m venv /tmp/adp-webkit
/tmp/adp-webkit/bin/pip install playwright==1.51.0
/tmp/adp-webkit/bin/python -m playwright install --with-deps webkit
node local-preview/serve.mjs --accounts
```
Separate terminal, one width per invocation, restart disposable server between invocations:
```sh
ADP_VIEWPORT_WIDTH=320 /tmp/adp-webkit/bin/python scripts/qa/webkit-account-cookie.py
ADP_VIEWPORT_WIDTH=390 /tmp/adp-webkit/bin/python scripts/qa/webkit-account-cookie.py
ADP_VIEWPORT_WIDTH=402 /tmp/adp-webkit/bin/python scripts/qa/webkit-account-cookie.py
```
Never set a hosted URL. Guard requires loopback and disposable chooser marker. Inspect stdout, report.json, failure PNGs and viewport images under screenshots/webkit-accounts/<nonce>; Actions uploads per-width artifact for seven days. On failure record width, route, action, expected/actual, revision, report and screenshot; reproduce at same width before modifying production code. Do not relax assertions just to get green. New test execution pending at authoring: local git DNS failed, pnpm and WebKit executable unavailable; connector-only edits. Verify latest head run, not merely original #17 success.

## Remaining browser coverage (not claimed passed)
Home and all module surfaces: new smoke checks pending; full CRUD not covered by this extension. Existing scripts/qa/browser-journeys.mjs covers nutrition, hydration retry, academic goal edits and dirty navigation, and injected-cookie switching using Chromium; do not describe as WebKit proof. Focus start/pause/resume/finish, habits create/check/reload, finance account and transaction CRUD, workout start/set/finish/history, food diary writes, calendar CRUD, Settings appearance persistence, modal dismissal, offline and error recovery still require actual WebKit journeys. Console errors are captured for review, not automatically accepted; uncaught exceptions fail. Safe-area/keyboard/standalone PWA behavior cannot be proven by viewport emulation. No physical device or staging tests performed.

## Physical iPhone Safari + Home Screen PWA owner checklist
Use final private staging URL only after Agent 09 confirms staging isolation and exact SHA. Use two designated synthetic staging identities, not live personal records. Record iPhone model, iOS version, Safari vs Home Screen mode, SHA, time, expected/actual and nonpersonal screenshots; repeat critical checks in both modes.
- [ ] Signed-out visitor denied; sign in as A, verify account; switch to B in another Safari tab, return to A tab and confirm no stale A data on B; switch back and confirm A records.
- [ ] Home: all five dock icons respond, Tasks/Habits and Nutrition links open, back returns correctly. Scroll top/bottom; no sideways page scrolling; dock stays reachable and does not cover last control. Check notch, Dynamic Island and home indicator in portrait.
- [ ] Academics: select synthetic subject, start/pause/resume/finish timer, save session and reload. Edit course notes; cancel/back honors unsaved draft.
- [ ] Tasks/Habits: create task and habit, complete each, reload; edit/delete synthetic item; dismiss dialog by supported control and ensure no unintended save.
- [ ] Financials: create synthetic account and 10.25 EUR expense; confirm cents and balance, edit/delete and reload. Numeric keyboard must not hide amount/save controls.
- [ ] Training: start synthetic routine, record set/reps/weight, finish and reload history. Check numeric keyboard and scrolling in workout.
- [ ] Nutrition: log food, change portion/meal, verify totals, delete; add water and reload.
- [ ] Calendar: create/edit/delete synthetic event; switch Day/Week/Month, scroll full timeline, verify after reload.
- [ ] Settings: change appearance, reload, switch back; check notifications permission prompt, cancellation and denied state.
- [ ] While synthetic edit is open, turn off network, attempt save; no false success, no record duplication, understandable recovery after reconnect. Verify reload/offline only as documented; never use live records.
- [ ] Safari Share → Add to Home Screen; launch icon; verify standalone layout/safe areas, keyboard, touch, back/in-app navigation, persistence after close/reopen, sign-out/switch, update to expected revision and no stale cached account data.
- [ ] Record and report every blocker. Any data leak, lost/duplicate write, sign-in failure, inaccessible primary control or false saved indication blocks release.

Physical Safari and PWA: NOT RUN. No private staging URL verified by this agent.


## Issue #29 continuation — matrix failure investigated (28 Nov 2026)
Supervisor assignment [#29](https://github.com/akilaperera7/ADP-ONE/issues/29); coordination [#31](https://github.com/akilaperera7/ADP-ONE/issues/31) and [combined PR #21](https://github.com/akilaperera7/ADP-ONE/pull/21). Combined head observed 7e3914da472e899b5c4259bed26166af194dfacf; not the tested branch. Supervisor now designates #13 as canonical CI, superseding earlier #14 recommendation.

Original extension at c5daba927291c8b187c5455811a9d0a914cf7e5c: [run 46085365294](https://github.com/akilaperera7/ADP-ONE/actions/runs/46085365294), FAIL all widths. Jobs 140793577001 (320), 140793577282 (390), 140793577211 (402). Independently read logs: build, syntax, nonlocal guard, five account checks and 12 layout/dock/touch PASS lines per width (including repeat Home, task/habit tabs, Academics, Financials, Training, Calendar modes). Then all failed at capture_layout nutrition-entry expect(dock).to_be_visible, locator not found. Reproduction: Home → Log nutrition opens LogFoodDialog (OneNutrition openLog initializes log), making background navigation inaccessible. Test was incorrect; do not remove modal isolation. Artifacts: [320](https://github.com/akilaperera7/ADP-ONE/actions/runs/46085365294/artifacts/15239016904), [390](https://github.com/akilaperera7/ADP-ONE/actions/runs/46085365294/artifacts/15238444953), [402](https://github.com/akilaperera7/ADP-ONE/actions/runs/46085365294/artifacts/15238434721). Metadata verified, PNGs not visually reviewed.

- 44c38af312c170b5dac3b0cee56f860bbe0ef8b3 corrects modal-aware test (Log food heading, inaccessible background dock, Close, no write, restored dock); adds 390 full-page captures, actual dark/light Settings reload and server read, console/request failure and HTTP error reporting. [Run 46086011031](https://github.com/akilaperera7/ADP-ONE/actions/runs/46086011031) queued when checked.
- eeef3c210a2291de215176be6f069406fa95657e adds Focus start/pause/resume/finish, real elapsed time, exactly one persisted timer record, reload; food fixture seeded through owner-scoped local API, actual UI diary add/edit meal and quantity, assert macros, reload and deletion. New exact-head CI not yet verified. No source app edits; no secrets or live records.
- Pending: new matrix completion, inspect actual errors/screenshots, complete habit, financial, workout, calendar mutation and offline recovery browser journeys. Existing partial PASS lines are not full matrix green; test corrected, resolution not yet verified. Real Safari/PWA and hosted authentication remain NOT RUN. Agent 08 should consolidate validated script/matrix into canonical #13 on combined head; Agent 10 notified.
