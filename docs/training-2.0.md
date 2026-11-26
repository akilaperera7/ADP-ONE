# ADP Fitness Training 2.0 — 26 October 2026

## Existing system and preservation

Updated the existing React/Vinext project, not a replacement application. The four imported Upper/Lower routines and the live in-progress Upper 2 workout were inspected read-only. No live workout, nutrition, profile, or routine records were modified as test data.

The actual storage split is Supabase Auth + Supabase nutrition_logs/training_plan_imports, with workouts, routines, measurements and other workspace records in the Site's D1 database. Workout decimals are stored as REAL values in D1, not Supabase. This release deliberately preserves that architecture. No schema migrations, permissions, keys, hosting audience or account changes are needed.

Existing Supabase public tables both have RLS enabled. Policies restrict records to auth.uid() = user_id; update policies include USING and WITH CHECK. The Worker validates Supabase identity, then derives D1 owner_id server-side; composite ownership keys and foreign keys remain in place. Advisory findings predate this update: leaked-password protection is disabled, and the nutrition user_id foreign key lacks a covering index. They are not altered by this frontend/workout release. References: https://supabase.com/docs/guides/auth/password-security#password-strength-and-leaked-password-protection and https://supabase.com/docs/guides/database/database-linter?lint=0001_unindexed_foreign_keys.

## Workflow research and decisions

Research used official product documentation and JEFIT's developer-maintained App Store description, not hands-on trials of those native apps.

| App | Useful workflow | ADP application |
| --- | --- | --- |
| Hevy | Previous sets beside editable current values; automatic rest after checking a set | Keep previous values visible at phone widths, prefill actual completed values, one-tap check |
| Strong | Templates separate from sessions; per-exercise automatic rest with adjustments and skip | Preserve routines, put session-only adjustments in a small options menu, timestamp-based timer |
| FitNotes | Compact set logging, completion markers, exercise history and progression | Put all exercise cards on one screen; optional effort fields; direct history/progression |
| JEFIT | Configurable exercise timers, custom exercises, session notes, volume and progression | Keep focused session adjustments and completed-set summaries; avoid adding AI programs or social screens |

Sources reviewed:
- https://www.hevyapp.com/features/track-workouts/
- https://www.hevyapp.com/features/track-exercises/
- https://help.strongapp.io/article/231-rest-timer
- https://help.strongapp.io/article/105-about-templates
- https://www.fitnotesapp.com/workout_tracking/
- https://apps.apple.com/us/app/jefit-workout-plan-gym-tracker/id449810000

## Actual changes

- `components/fitness/workout.tsx`: scrollable exercise cards with set number, previous performance, kg, reps and 44 px completion controls. Optional RPE/RIR live in Workout options. Session adjustments include rest duration, exercise replacement, notes, adding exercises/sets and removing the last unfinished set. Completed sets cannot silently be relabelled as a different exercise.
- `components/fitness/training.tsx`: today's workout remains the default start point; the existing split and settings editor are preserved. Warm-up notes collapse; active workout has the prominent resume action. History includes duration, reps, completed sets, volume and exercise progression.
- `lib/fitness/numeric.ts` and shared numeric fields: text-backed input with decimal keyboard hints, a single comma/dot parser, range and integer validation, no step rounding or per-keystroke string coercion. Workout raw input survives route changes and reloads.
- `lib/fitness/workout-session.ts` + `components/fitness/workout-state.tsx`: account-keyed device journal above route changes, immediate local persistence, debounced serialized cloud saves, pending snapshot persistence, explicit saved/pending/offline/error states, conflict review and retained device backup. Timer deadlines and finish timestamps persist. Storage failure is visible.
- `components/fitness/store.tsx`: detailed save acknowledgements expose the returned revision; background workout saves do not spam toasts. Requests time out rather than hanging indefinitely. Sample workouts persist separately in sessionStorage and remain clearly labelled.
- `lib/fitness/repository.ts` + validation: an exact repeat request returns the current workout rather than failing on the prior revision. Different stale edits still fail with 409 and cannot overwrite a newer device's data. IDs and the one-active-workout index prevent duplicates.
- `app/training-theme.css`, layout and PWA metadata: #090F13 background, #17282D surfaces, #9ADAC8 accent, #E7F2F2 text, system typography, dark controls and dialogs, visible focus states, reduced-motion support, safe-area spacing. Other sections retain their functions.

## Root causes fixed

Workout inputs were `type=number` with immediate `Number(event.target.value)`. Browsers can discard commas; React's numeric value erased partial strings such as `7.` and treated empty text as 0. Effort/routine fields with a numeric step bypassed the existing limited decimal helper. Numeric inputs now retain the user's string separately from parsed values.

Unsaved edits lived inside the route component and were saved only on explicit Save, completion or changing exercise. Navigating away lost them. Rest deadlines were also component-local and reset on remount. Save responses could race later edits, and retries with an already-accepted revision could produce conflicts. The persistent serial journal addresses all of these without changing stored workout schemas.

## Verification

- 13 workout reliability tests: comma/dot precision, partial strings, backspace/empty validation, edits during in-flight requests, lost response replay, reload reconciliation, offline finish, duplicate finish, timer restoration, stale conflict handling, storage failure, corrupt journal rejection and completed-only autofill.
- 29 database/calculation tests: actual repository against file-backed SQLite with all production migrations, owner isolation, normalized round-trips, decimal storage (7.375), idempotent completion, durable reopen, stale writes, routines and prior nutrition/habits/study behavior.
- Existing nutrition regression suite: mapping, server-calculated edits, identity, payloads, pagination, failure handling.
- TypeScript compilation and production Worker build.
- Chrome UI: start, edit `7,5` and `7.375`, reps 12 and 8, complete sets, timer adjustment/skip, navigation to Nutrition, page reload, resume, finish and history. Result: two completed sets, 20 reps, 149 kg, exact raw weights retained. A subsequent workout autofilled 7.5 × 12 and 7.375 × 8. Empty input prevented completion; backspace preserved `7.`.
- Responsive iframe QA uses real CSS viewports in Chrome, not iOS simulation. 320 px, 390 px and 768 px frames had no horizontal document overflow (content widths 305, 375 and 753 px after the desktop scrollbar). Exercise replacement, rest changes and adding a set were exercised at compact width. A shared body-measurement field accepted `88,75` and saved 88.75 in sample mode. These sample changes never touched live accounts.

## Limits

Real iPhone Safari, Italian/English iOS keyboard events, standalone PWA installation and signed-in production writes were not tested. Numeric strings and browser behavior were tested in Chrome; backend saves were verified against the actual repository with isolated test accounts. Cold opening while completely offline still shows the existing offline fallback; reconnect and sign in to recover the account's device journal. A loaded page can retain edits during a connection loss. Device-only drafts and rest deadlines do not sync across devices until valid workout data is saved. Browser storage clearing removes unsynced device copies. No closed-app alarm or lock-screen widget is claimed.

Database volume sums completed weight × repetitions without changing stored weight precision. Duration is wall-clock elapsed time including rest. Saved routine targets remain separate from actual completed set values.
