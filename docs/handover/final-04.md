# Agent 04 — Calendar and Settings release handover
Status: PARTIAL / source corrections committed and isolated geometry tests passed; not mobile release acceptance.

## Revisions
- Candidate/base: 6832be861308e616ee49a8b55ac0ac4c7cfb86d4, release/mobile-candidate-20261127, integration PR #11.
- Branch: final/04-calendar-settings.
- Final code and test revision: 9674e068a0cd92a8fd660939947063a54364ca03 (documentation commits follow).
- PRs #9 and #10 are ancestors; #10 tip 40390e86e66e6e5b3beec0bc75961c3a6ade4c30 differs from candidate only in minutes. Do not replay either patch.

## Changed files
- components/fitness/career.tsx: exact time block geometry instead of 20px minimum; compact class for short blocks; 24:00 label remains inside timeline; preserve current hash route when consuming event deep links.
- app/career-calendar.css: scoped compact block padding and dynamic 24-hour height (also on legacy career entry). No shared dock/global token changes.
- lib/fitness/calendar-grid.ts: pure geometry calculation.
- tests/agent04-calendar-grid.test.mjs: four numeric tests and source wiring assertion.
- components/fitness/settings.tsx: guarded device storage reads/writes; update displayed preference only after successful persistence; explicit failure toast.
- components/fitness/notifications.tsx: secure-context and iOS Home Screen checks before unsupported API detection; prevent activation during unknown permission state; avoid requesting already granted permission.
- docs/handover/final-04.md and AGENT-MINUTES.md: handover.

## Review and limitations
Calendar Day 10:1842, Week 7:578, Month 10:1964. Existing Day palette in iphone-calendar-training.css was retained; direct Figma screenshot request for 10:1842 returned access denied. Do not claim new palette fidelity. Source review covered day/week/month/agenda, overlapping column layout, timeline, event editor create/edit/delete/duplicate, weekly-series confirmation, timezone wall-time validation and DST handling, midnight segments, deadlines and date navigation. No separate all-day event flag found in editor; full-day time range is 00:00–24:00. Do not introduce a new all-day schema. Short events may have clipped visual labels; Agenda is the existing alternative for full details. Verify dense short and simultaneous events with real screenshots and touch input.

Settings hub and implemented detail routes reviewed: profile/account, appearance, Home widgets, app layout, units/language, training, nutrition, goals, integrations, privacy, quote, notification/timing, data/export, recovery and install. Theme and targets are account-backed; motion, solid panels and calendar default are device-local. Native widgets and Apple Health are not connected in the web app. ADP calendar is internal; external Google Calendar integration is not verified and no live calendars were accessed. RecoveryPanel uses expected-account header and restore confirmation; no restore/export with real data. Prior PR #10 captures and metrics are historical evidence only (docs/recovery/evidence/pr10-appearance-figma.webp, pr10-settings-edge.webp, pr10-settings-metrics.json). Retain prior Settings layout, single back and dockless detail behavior.

iOS web push: requires supported iOS Home Screen web app, secure context, user-initiated permission, service worker, subscription, configured server and functioning scheduler; permission granted or provider acceptance is not device delivery proof. Browser code cannot provide unrestricted native notifications or native widgets; optional native bridge requires actual wrapper. Physical iPhone lock-screen delivery, denied permission recovery, quiet hours, privacy, snooze and backend heartbeat remain unverified. No change to live subscriptions or notification settings.

## Evidence
PASS: four isolated Node tests (37/60px/hour, adjacent 15-minute events, midnight, move/resize), 0 failures. Node 22.16.0, globally installed TypeScript; not pinned Node 24/pnpm 11.25.0. Both reconstructed local helper and test blob hashes matched remote: 0c42d20a24dae3050346e58da42a1df9baaad9f7 and 4221e4f8569c34ca16de704818fff1bccac00902. Command: ADP_TYPESCRIPT_PATH=<global typescript.js> node --test --test-name-pattern='short adjacent|midnight boundary' tests/agent04-calendar-grid.test.mjs.
PASS: checked five source wiring assertions against remote files directly; the fifth Node test was not run locally. GitHub compare confirms six scoped code/test files and base ancestry.
BLOCKED: private git ls-remote failed DNS (Could not resolve host: github.com), pnpm not installed, pinned Node unavailable. Full install, typecheck, full suite, build, browser, actual screenshots and physical Safari NOT RUN. No fresh Figma capture (permission denied). No full app verification claimed.

## Integration gate
Agent 01: only app/career-calendar.css was edited, no global style changes; review any overlapping stylesheet changes when integrating.
Agents 06/08: run pinned frozen install, typecheck, complete regression/build; check Day/Week/Month/Agenda on 320 and 390×844, dark/light, toolbar and 24:00 scrolling, dock clearance, nested scroll/touch, dense/short/overlapping events, creation/edit/delete, date boundaries/DST/weekly series, Settings routes and persistence. Test backup/export/restore and notifications with isolated synthetic accounts only. Capture actual screenshots and physical iPhone delivery evidence. Agent 07 to verify owner isolation, recovery integrity and notification API authorization; do not modify production data.
No deployment or merge; leave draft until gates reviewed.
