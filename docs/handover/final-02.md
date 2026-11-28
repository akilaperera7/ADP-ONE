# Agent 02 — Academics release handover (2026-11-28)

Status: PARTIAL, draft review only. Candidate base 6832be861308e616ee49a8b55ac0ac4c7cfb86d4. Code/test revision 65f5c25ea95f230ec473808e765e3be1870e6e15 (subsequent commits are handover/minutes). PR #7 head 6063ccf and #8 head f49c2ad are both ancestors of the candidate; do not replay them.

## Changed files
- components/fitness/focus.tsx: retain disconnected sample draft in sessionStorage; preserve existing authenticated localStorage key; share validation for hydration and cross-tab messages; guard actions until hydration, reset/retry/finish while save is in flight; reject stale expiry/completion updates by identity; avoid re-saving an already-known session ID; distinct zero-time/break feedback. No schema or account key migration.
- lib/fitness/academics.ts: keep qualifying streak through a short session today without changing the existing 60-second qualifying-session rule.
- components/fitness/figma-mobile-academics.tsx: sum raw seconds before displaying rolling seven-day hours, rather than rounded daily minutes.
- components/fitness/course-v2.tsx: clear inProgress when toggling task completion, consistent with academic directory.
- components/fitness/academic-directory.tsx: display short durations in seconds instead of rounded zero minutes.
- tests/final-02-academics.test.mjs: five regression cases.

## Evidence
PASS: 5/5 isolated logic tests, 0 failures, 0 skips, Node 22.16.0 and TypeScript 5.8.3. Executed the committed test file in a disposable directory with verbatim relevant source excerpts (not a complete checkout); FNV-1a fingerprints matched connector contents: model helper excerpt 129583c1 (817 chars), academics pre-sample excerpt 51c6ce6a (3699 chars), test 8a9e2618 (2938 chars). Test Git blob f3b3fffa447a0d2e4dfaa7dd30e54cb41d91c97e. Tests exercise exact timing, serialized drafts, stable session ID and finish time, break/zero-time exclusion, study totals and streak. This does not exercise React effects, server upsert or actual reload. GitHub compare shows six code/test files, seven commits before handover. No full build/typecheck/Worker/Playwright/Safari run; direct clone failed DNS, pnpm missing, Node not pinned. Figma screenshot request on primary connection returned edit-access error; no fresh confirmed reference screenshots or app screenshots. Prior PRs contain source adaptations for 7:345, 27:2597, 10:1076, 27:2543, 27:2640, 16:1552, 29:2792; retain them. No new visual acceptance.

## Reproduce on isolated checkout
Fetch final/02-academics and check the exact PR head. Node 24 / pnpm 11.25.0:
```sh
pnpm install --frozen-lockfile
node --test tests/final-02-academics.test.mjs
pnpm exec tsc --noEmit --incremental false
node --test tests/*.test.mjs
pnpm run build
node scripts/qa/test-worker.mjs
node scripts/qa/test-project-files.mjs
```
Use documented disconnected preview and isolated test accounts only. Run existing browser-journey/gallery infrastructure rather than adding a duplicate pipeline. At 390x844 and 320x844, verify keyboard, scroll, safe areas, back navigation, loading/errors and all course tabs. Create course, edit credits/goal, add/check topic, edit titled and legacy notes, test unsaved guard, add valid resource, open authorized private file, create/edit exam, create and complete/reopen tasks and habits, reload each. Verify study history and analytics against raw recorded seconds. Timer: start/pause/resume/reload/reset, finish early/expiry/break; confirm exactly one persisted ID after retry/lost response, reset during delayed save, two tabs, account switch and second-account negative checks. Compare actual captures with the seven approved Figma nodes. No credentials or real account writes.

## Blockers / next action
All full browser journeys, authenticated persistence and account isolation, private resource access, duplicate-write integration evidence, actual Figma comparison and physical Safari remain NOT RUN. No global styling, backend, migrations, production, develop or main changes. Agent 06/08/10 should execute the pinned pipeline and browser gate on this draft branch and reconcile results before integration; do not claim release readiness yet.

## Pre-03:00 sprint delta — issue #25
- Source/test commit: 1fe5d9cabf35ff0749d7c917399bd59e51a14e58 on final/02-academics, draft PR #37. Parent 987dd305d4d49ec52bc2d113aaa9eeceb06850b3. Latest combined branch inspected: e128d62a59e6f376519001fb21253f20a8c05e81 (PR #21; may move). The failing default Chromium journey in run [46086066966](https://github.com/akilaperera7/ADP-ONE/actions/runs/46086066966) incorrectly waited for the clean course detail's hidden main dock.
- Only scripts/qa/browser-journeys.mjs default runJourneys() changed: assert dock hidden on clean course detail, use actual accessible ‹ Courses and ‹ Academics controls and assert return hashes/headings; retain both 240-minute dashboard assertions and captures; add authoritative persisted goal assertion. Explicitly open collapsed Original notes editor; use actual course back link to test rejection and confirmed discard, preserve rejected history-back, two prompts, draft retention and persisted empty notes assertions. Remaining journeys untouched.
- **PASS** reran 5/5 timer/study logic tests, 0 fail/skip, in disposable source-excerpt fixture with identical committed test blob f3b3fffa447a0d2e4dfaa7dd30e54cb41d91c97e and matching earlier excerpt fingerprints. **PASS** inspected exact GitHub commit diff and checked course/directory control names against current combined source. **NOT RUN** new browser journey, full build/typecheck, authenticated persistence, screenshots and Safari: private clone DNS failure, Node 22.16.0, pnpm absent. No PR-triggered workflow runs returned for previous PR #37 head/merge SHA or this source commit at check time. No evidence that React timer effects/server upsert or mobile journey passed; source/logic evidence only.
- Integration: Agent 10/Work should cherry-pick ONLY the narrow 1fe5d9c browser hunk (or merge #37 with review); preserve independent Finance/Training changes to the shared script; no full-file replacement. Run canonical default Chromium/WebKit gate on exact combined revision and verify timer start/pause/resume/reset/finish/reload/retry/account isolation and single persisted session. No production/main/combined writes or new workflows. Keep issue open pending evidence.
