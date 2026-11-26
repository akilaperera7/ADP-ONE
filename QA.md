# Training 2.0 · 26 October 2026

See [the Training 2.0 implementation and verification report](docs/training-2.0.md) for current changes, tested workflows, storage architecture and limitations.

---

# Monochrome simplification · 24 October 2026

- Urbanist is self-hosted with its OFL licence. Neutral glass surfaces, a black/yellow monogram, and yellow/orange/red accents follow the supplied reference.
- Four navigation items: Overview, Training, Nutrition, Career. Old #academics, #habits, and #progress links remain compatible.
- Overview combines daily training/nutrition/study/habit/task summaries and expandable full progress. Training selects a day and starts saved routines; editing and deletion are isolated in a settings sheet. No stored plans, auth logic or repository schemas changed.
- Career groups Plan & focus, Habits & to-do, Study progress. Focus timer remains available as a mini-player when switching Career sections.
- Browser QA: overview/progress expansion, training start, set completion, settings drawer and routine editor, Career section switching, and mini timer pause. Desktop, 390px and 320px layouts checked; fixed a legacy grid-span collision found at 320px. Nutrition visual review completed.
- TypeScript passes. All 27 data integrity tests and nutrition tests pass.
- Google Calendar is NOT connected. The mandatory native Sites plugin eligibility tool is absent from the available registry, so no connector IDs were guessed, no provider credentials copied, and no calendar snapshots published. Existing D1 calendar remains editable; UI explicitly says Google is not connected. Hosted calendar consent/reads/sync are unverified and unavailable pending the supported integration path.
- Signed-in production data and cross-device sync were not exercised in this session. Browser interactions used labelled sample mode only.

---

# Academics and glass interface — 24 October 2026

Verified for this release:
- TypeScript compilation and production Worker build.
- 27 database and calculation checks, plus existing nutrition regressions. New checks cover academic account isolation, persistence after reopen, repeat-session idempotence, date/duration validation, weekly recurrence across the daylight-saving boundary, zero-day chart points, streak boundaries, and timestamp-based countdown/pauses.
- Browser preview: create and complete a task; create a weekly event and see it on the following Saturday; start/pause a timer, navigate between pages, finish early, and see the subject/topic/duration in the study log.
- A real one-minute countdown completed automatically while on another app page and produced exactly one one-minute study log entry. Full-page focus view opened and closed successfully.
- Responsive preview at 390px and 320px: no horizontal body overflow. Browser-rendered checks of the academic and nutrition layouts.
- New SVG logo and raster PWA icons, dark form states, reduced-motion support, and keyboard-accessible controls.

The academics tables use the existing authenticated, owner-scoped D1 repository. New accounts have empty academic history. Sample schedules and sessions are explicitly labelled and remain memory-only. No live user's academic data was fabricated or imported.

Timer state is a device-local draft, restored after refresh and mirrored between same-account tabs. Completed sessions are saved through the authenticated API with a stable ID for safe retries. A session is attributed to its starting date in the profile's timezone. Paused time and breaks do not count. The browser may suspend execution; countdown is reconciled from timestamps on return, capped to the chosen duration. Pending saves remain in the draft until saved or explicitly discarded.

Verification limits: signed-in production writes and cross-device synchronization were not exercised using a real account. Document Picture-in-Picture is feature-detected, but unavailable on the HTTP preview; its native floating-window path could not be exercised. Unsupported browsers use the full-page focus view. No native wallpaper or lock-screen widget, closed-app alarm, or external calendar synchronization is provided.

---

# Habits and to-dos update — 15 October 2026

Passed for this update:
- TypeScript check and production Sites Worker build.
- 20 repository integrity checks, including account isolation, habit validation, canonical daily IDs, reversible checkoffs, task persistence after database reopen, and missing graph data.
- Nutrition regression tests for server-calculated edits, identity scoping, pagination, and failure handling.
- Local browser interactions: check/uncheck habits, save 10,500 steps, add and complete/reopen a task, verify line-through styling, previous-day navigation, 30-day charts and individual habit selection.
- Browser layout checks at 320px, 390px, and 1366px; no horizontal page overflow at either phone width. No browser console errors were reported.
- Existing comma decimal input accepts 93,5 as valid without saving a measurement.
- Additive migration 0002 is included in dist/.openai/drizzle. Publication must apply it before serving the new Worker.

Corrections: stale background reads no longer replace a newly saved change; account loading blocks premature writes; save status reflects pending/error state. The new records use the existing account-scoped D1 storage. Live account login and cross-device behavior were not exercised in this local browser session; account isolation and durable repository behavior were verified in tests.

The notes below describe earlier releases and their then-current limitations.

---
# Verification — ADP Fitness V1 preview

Passed:
- TypeScript type checking of all source files.
- Production Worker build, including a default fetch handler and the generated 14-table D1 migration.
- 12 integration checks using the generated migration in a file-backed SQLite database and the application's actual data repository:
  1. New-account initialization and separate exercise ownership.
  2. Server-calculated nutrition ignoring fabricated client totals.
  3. Historical food snapshots surviving product changes and quantity edits.
  4. Recipe fractions and nutrient arithmetic.
  5. Cross-account reads/references/deletes rejected.
  6. Normalized workout/exercise/set round-trip.
  7. Completed-set volume and estimated 1RM bounds.
  8. Stale device revision rejected with saved data intact.
  9. Only one active workout per account.
  10. Persistence after database close and reopen.
  11. Workout deletion cascades only related records.
  12. Invalid dates and negative nutrient values rejected.

Source review and refinements:
- Corrected the mobile macro-card cascade: retired positional first-child selectors that overrode the stacked grid, constrained the readout column, and added container-sized figures plus a narrow-screen single-column fallback.
- Removed the calorie gauge's accidental square outline by replacing its collision with the Tailwind `ring` utility; both calorie displays now use a borderless, thinner, softly graded circular gauge. Values and progress calculations are unchanged.
- Macro readouts now separate the amount, gram unit and target; targeted render checks covered ordinary, zero and over-target values without non-finite progress.
- The muscle schematic uses curved, rounded regions and a responsive layout. Its standalone SVG was rendered and visually inspected; muscle names and set totals were preserved.
- Latest visual-only refresh: light frosted cards and soft green/apricot gradients, Manrope interface text and locally served Doto dot-matrix figures, title-only ADP Fitness branding, centered schedules and circular activity markers.
- Data model, sample records, validation, repository, account handlers, migration and state store were verified unchanged against the preceding published version.
- Nutrition uses separate macro cards, meal accents and more readable food rows. Recent sessions and Workout history omit total-lifted figures; workout records and individual sets are preserved.
- Raised undersized interface labels and touch controls.
- Kept all sample nutrition marked Estimated; no sample labels are described as verified.
- Removed unfinished sets from the prior-performance reference.
- Added RPE/RIR field switching for a compact mobile set table.
- Preserved source snapshots on meal edits and displayed logged-day denominators.
- Added origin/JSON checks, HttpOnly Secure cookies, no-store API responses and ownership scoping.
- Removed unused starter icons and added app-specific icons, PWA metadata and a non-data-caching offline fallback.

Unavailable / pending:
- The internal browser preview could not load despite the preview service reporting running. No visual screenshot QA or live browser/device interaction result is claimed.
- WebMCP registration was implemented with feature detection, but a supported browser test context was unavailable.
- The Supabase plugin is connected, but a project has not been created or configured for this app. Email signup/sign-in, provider token refresh/revocation, password recovery and live cross-device synchronization require configuration and end-to-end verification. The UI honestly stays in clearly labelled temporary sample mode until a verified fitness account is available.
- Installation and real-device mobile/tablet/desktop checks remain to be completed with the published preview.

Run: node tests/data.test.mjs
Run: node node_modules/typescript/bin/tsc --noEmit
Build: node /root/.codex/plugins/cache/openai-curated-remote/sites/0.1.75/scripts/build-site.mjs
