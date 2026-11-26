# Recovery audit · 26 November 2026

Input was ADP-One-Migration-Checkpoint.zip and the supplied master project instructions. The separately named audited ZIP and the paused Supervisor workspace were unavailable. Five of five embedded SHA-256 checks passed. The Agent 04 manifest matched all 25 listed files and the Commander manifest matched all 15. The Commander source ZIP contains 449 files and has SHA-256 affe9b3ab82f9def24790a5cb1a5d8258d304f6791bf25ad4186b6957633c870.

| Artifact | Identity and disposition |
| --- | --- |
| b16 Git bundle | 636804cfdbb1f96a1e2629216a8e0aba953c1410, with earlier remote head b162fbe6207fbab392da47ede74e0476a4a25538. Preserved in original bundle. |
| Agent 06 cumulative and update bundles | 657a301407594b42f5bef62c3ee985c3166df687 and d8f3efa090b360a0503d99cc31537c67a3e23609. Imported into local history. The three bundles together expose 30 commits. Full strict Git object check passed. |
| Round 2 | Reported staging base b4f5933aa587136310ee34f0e708131136816a04 and reported local head 8b5272031036db3e082c6fc889551557c6ee9948. Commit objects unavailable. The cumulative patch reverse-applied after removing the later food chooser patch. |
| Commander | Reported synthetic head cfac2cd0abfa6ae1acd0a8362c1ab480f17e70ee. Exact original commit metadata unavailable. The recovered Git tree is 3f70bda48622b4bc81b759c7f0a974727a552b3b. Removing and reapplying Round 2 and chooser deltas reproduced the archived tree. This round trip verifies patch consistency. The independently reported 449-file reconstruction is historical evidence. |
| Agent 04 | The Course Notes patch passes a reverse-apply check on Commander. Keep its separate handover and fixture captures. Do not reapply. |
| History bridge | Recovery bundle commit 078d0e0798955e2571f825809013ed7579e5f6ac records the exact Commander tree above d8f3efa. This is an archival reconstruction. The intervening original Git ancestry is unknown. |

The credential scan inspected all 885 reachable Git objects by enumerating objects and scanning blob, commit and tag contents, plus extracted source, handovers, patches and logs. Checks covered common provider tokens, private key headers, credential-bearing connection strings, assigned token/password literals and sensitive filenames. Two distinct literal matches were synthetic authentication fixtures in backend-recipe-routes.test.mjs and nutrition-logs.test.mjs. The blank environment templates, database schema migrations and local synthetic QA records are part of the source. The first scan identified no private environment file, credential or database dump. Its false negative for embedded account data is documented below. Detection was pattern-based, without contacting credential providers.

## Coverage by handover

| Agent | Available | Missing or unverified |
| --- | --- | --- |
| 01, design | Figma page metadata, frame inventory, saved reference exports and comparisons | Standalone design, asset and approval handoffs |
| 02, daily frontend | Integrated source, Round 2 habit captures and regression evidence | Standalone Round 4, paused Home/Settings/navigation fixes |
| 03, Training and Nutrition | Integrated changes, Round 2 activity captures and replay scripts, Commander chooser increment | Standalone Round 5 and latest paused polish |
| 04, finance and academics | Complete supplied Round 4 v01 ZIP with source, patch, logs, fixtures and screenshots | Other standalone rounds and original commit ancestry |
| 05, backend | Historical merged commits, schema, API contracts in code, synthetic Worker checks | Standalone backend and cross-agent handoffs, independent live schema inventory |
| 06, integration | Integrated Git bundles, QA package, historical acceptance, Round 2 archive | Latest hosted version, private URL, physical Safari evidence |
| Supervisor | One Commander archive, project instructions and explicit design decisions | Second Commander archive, separately named audited package, full approval transcripts and later paused edits |

The earlier QA package reports 83 tests at its saved application revision. Round 2 reports 95, and Commander reports seven focused assertions. Current verification independently passed a frozen installation, type checking, production build, 95 Node tests, local Worker ownership checks and synthetic 390 × 844 Chromium replays. Current screenshots and logs travel with the master package. Visual acceptance and hosted iPhone verification remain open.

## Correction after the first import

The initial scan missed an account identifier and personal calendar payloads embedded in six application modules. They included an individual timetable, exam records and one-time schedule transformations. The first two GitHub branch tips contained these files. The owner authorized replacing those histories. The sanitized recovery checkpoint excludes the six modules, their startup calls, private test fixtures and related documentation details. Database schemas, generic calendar CRUD and previously persisted records remain compatible. The private one-time imports are retained in the original archives. Recovering or running them requires a separate explicit decision about a particular account. The private archive must never be pushed to GitHub. Old commit URLs or provider retention can outlive ref replacement.

The original Drive backup ADP-One-Handoff.zip was also recovered and passed ZIP integrity and Git bundle verification. Its commit 99acfc54484be08ccc95e92edf0161a10dba7630 is an ancestor of d8f3efa. Its design/index.csv lists 103 saved design exports and their context. It adds 62 evidence files. These are historical materials. The separately named audited ZIP remains missing.

The authorized replacement preserves an intervening README edit from GitHub. The six retired modules represented private one-time account provisioning. The sanitized application no longer seeds the personal calendar on sign-in or in sample mode. Existing calendar, course and task rows continue through the same owner-scoped storage paths. The original import logic and its exact test fixtures are in the separately encrypted annex. The portable default does not require access to that annex.
