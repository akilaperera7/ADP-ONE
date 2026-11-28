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
