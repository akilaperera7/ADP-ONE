# ADP One · iPhone quality review · 16 December 2026

Private work on quality/iphone-20261216. GitHub app base fix/academics-course-roster at 4942784d480cf5c1639de031bfa9249fd9f24dfd. The recovered checkpoint 989f8ff830e9699cf3aa5cf2f1419979395c58f7 adds the historical Home, dock, Training, Fitness and QA changes including 12 December hydration and one-plot Weight. Main and develop were unsuitable bases. The integrated app and route captures correspond to 72ec5a00761c891e0ab44cc5426ced925e92b2e9, tree f4a184c23c35914b86f822c0350bfc4f0f32846f. The follow-up only changes exercise search sizing and course editor focus in product code.

## Design decisions and second review

- iOS and accessibility reviews favored an icon dock and larger hit areas around compact content. Home separates live and finished events, surfaces habit actions and offers food logging. At 320px with enlarged type, the Finals strip wraps below the heading.
- For an engineering student returning to a copied task, keep Study plans visible alongside Pulse controls. Distinguish timer totals, goals, plan readiness, exams and deadlines. Expand recurring events and include overnight continuations in the seven-day view. Copying plan data remains manual.
- For gym use, prioritize resume, food, hydration and weight entry. Keep the macro wheel. Use observed strength data and explicit insufficient-history states. The optional weight projection shares the measured axis and remains a guide.
- A data visualization review found a fixture with €66 available and €338 in the budget. Show both figures with separate labels, upcoming payments and recorded spending. Preserve ledger and account editing.
- Engineering and accessibility reviews kept time gaps legible and grouped short calendar events for selection. Rendered review caught the hidden Month control, inconsistent timeline height, short nutrition and notification actions and keyboard return from sheets. Settings search exposes deep links. Display preferences use per-account browser keys with legacy defaults. Google Calendar and automatic ChatGPT sync remain unconnected.

## Verification

Frozen dependencies, TypeScript no emit, production build and node --test tests/*.test.mjs passed, 199 tests with no skips. Local Worker ownership, stale write, recovery and logout tests passed. Browser tests used disposable synthetic accounts only.

Chromium and WebKit each captured 22 routes at 390×844, 320×700 with 150% root text, and 1366×900 plus two agenda sheets per build. Compare before and after by filename. The scanner counted 241 and 242 undersized control instances respectively across repeated layouts, then zero in both matrices. No horizontal document overflow in the matrices. These counts describe the controls scanned, not all possible UI states. The original fixture logged a missing recovery endpoint. The upgraded harness handles the synthetic request. Study plans, weekly recurrence and overnight checks failed on the recovered baseline and passed on both upgraded engines. These are private reproductions only.

Chromium tested water retry with the same identifier, date changes, account isolation and reload, weight range and sparse projection, finance CRUD, transfers, rollover and stale writes, Calendar CRUD, day geometry, view changes and reload. See the evidence archive for raw synthetic results.

## Release hold

The staging revision marker reported a7c6207f52082f65f90935f724e228a12f2bad28. Neither this commit nor prior QA revision 7f7f4dc4aa9376cd78970e94d04c71541188b71b could be recovered from GitHub. Cloudflare deployment af0c24cf-aeec-4e6b-b811-796d29b897d9 served version 5324013a-056c-420a-9ebd-710fd9ff2683 at 100% when checked. No deployment, production writes, database changes or binding changes were made.

1. Recheck the existing deployment and marker. Recover the exact source and compare built assets and configuration before porting the reviewed changes. Never overwrite unknown live changes.
2. Confirm backups and rollback for the existing Worker and bindings. Repeat synthetic QA in isolation. Verify physical Safari safe areas, text scaling, keyboards, VoiceOver, auth, recovery and notification delivery. Automated routes do not establish exhaustive sheet or hardware acceptance.
3. Obtain explicit release approval. Use the existing target with monitored rollout and restore the verified pre-release Worker version on regressions. Keep account data intact.

## Secondary verification

Run scripts/qa/accessibility-journey.mjs --strict-targets with ADP_ENGINE set to chromium or webkit after building. Each engine checks 64 screen states across 390 and enlarged 320, including settings links, timing, failed quote save and retry, account switches, project and cardio persistence, training settings, optional measurements and topic fields expanded, and keyboard return from three sheets. The final scans found zero document overflows, undersized controls or missing label candidates. This heuristic does not replace assistive technology testing.
