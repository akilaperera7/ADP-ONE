# Training 2.0 · Current storage and durability

Supabase owns authentication, nutrition logs and plan imports. Existing D1 records continue to own workouts and routines. No schema migration accompanies Training 2.0. WorkoutSession maintains an account-scoped local journal and serial outbox across route changes; saves use acknowledged revisions and exact-repeat idempotence. Planned routines remain separate from actual completed sets. The final visual layer is training-theme.css, using the dark mint palette and system font. See docs/training-2.0.md for full behavior and limits.

---

# Current navigation and theme

Four sections: `#home` (overview plus expandable progress), `#training`, `#nutrition`, and `#career` (plan/focus, habits/to-do, and study insights). Legacy hashes map to the merged views. The presentation update leaves the account-owned repository and database unchanged. `mono.css` is the final reference-driven theme layer; `glass.css` retains the neutralized layout styles. Urbanist font and its OFL licence are bundled locally.

Calendar integration status: no hosted Google Calendar connection is deployed. Sites app integrations require the native eligibility discovery operation; it was not exposed in this session. Add no guessed declarations or copied account tokens. When discovery becomes available, use visitor-scoped read-only Google Calendar calls, reauthentication/consent handling and bounded automatic refresh. Keep Google events separate from editable ADP study blocks and show independent source error/staleness states. Do not present a one-time import as ongoing sync.

---

# ADP — academic workspace update

The 24 October 2026 update introduces a dark violet glass visual system and an ADP monogram. Fitness routes and record handling remain available. The new `#academics` route adds academic tasks, editable calendar blocks with weekly recurrence, focus sessions, daily study totals, subject breakdowns, and access to the existing prayer and wellness habit logs.

The additive Drizzle migration 0004 creates `academic_tasks`, `study_events`, and `study_sessions`, each keyed by authenticated owner and ID. The shared state/repository/validation layers expose these collections. Existing Supabase authentication and nutrition integration remain unchanged. Current Site audience is public with account-scoped authenticated data; anonymous visitors receive the labelled sample workspace.

FocusProvider lives above page routing. Its local draft stores timing anchors and accumulated active seconds; completed sessions use the existing cloud API. Stable session IDs prevent duplicate retries. The optional floating view uses feature-detected Document Picture-in-Picture, with a full-page focus alternative. Study chart day attribution uses session start date in the user's configured timezone. CSV and JSON exports include academic records.

Earlier implementation notes follow for context; current verification is in QA.md.

---

# ADP Fitness

## Design
A quiet, precise training instrument: a pale-gray canvas, frosted white panels, soft green/apricot gradients, rounded pill controls and neutral text. Manrope is used for interface text and Doto for prominent dot-matrix figures; data-entry fields retain standard readable numerals. Desktop has a fixed sidebar and asymmetric working panels; mobile uses a five-item floating dock with a central Start control. The latest references informed appearance only: no content, calculation, data-model, persistence or authentication changes accompany this restyle.

## Architecture
React 19 + TypeScript, the bundled Vinext server framework, installed Shadcn primitives, Recharts and functional SVG data graphics. Cloudflare Workers serve the application and API; platform-managed D1 stores relational records. Drizzle-generated SQL migrations own the schema. No runtime schema creation or unstructured whole-workspace JSON storage.

The user chose an independent email account. A Supabase Auth adapter handles email/password account creation and sign-in, verification, refresh and sign-out. Tokens are HttpOnly Secure SameSite=Lax cookies, and identity is validated with the provider on each API request. No passwords are stored by this application; no provider service-role key is required. SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY must be connected before real account use. The hosting audience remains owner-private; its ChatGPT access gate is separate from the fitness account. Changing the hosting audience needs an explicit user request.

## Tables and relationships
profiles → nutrition_targets
owner-scoped exercises → routine_exercises → routines ← routine_days
owner-scoped exercises → workout_exercises → workouts
workout_exercises → workout_sets
profiles → measurements
profiles → foods
foods → recipe_ingredients → recipes
profiles → meal_entries

Every private record carries owner_id derived from the provider, never from request input. Composite keys and composite foreign keys preserve ownership across relationships. Meals snapshot nutrition, quantity, unit, source and confidence at logging time. Editing products or recipes never changes old meal totals. Recipe totals use full precision before display rounding. Sugar/sodium stay unknown when unknown; they are not changed to zero.

Statistics and four PR dimensions are derived from completed records: highest load, estimated 1RM, reps at each load, session exercise volume. The 1RM estimate uses Epley only for sets of 1–12 reps. Only completed sets contribute to volume. Nutrition averages specify logged-day denominators; incomplete days are not mislabelled as full-day averages.

## Screens
- Home: week schedule, next/active session, body trend, nutrition, recent sessions.
- Training: routines, schedules, exercise library and history.
- Workout: previous sets, inline kg/reps/RPE/RIR, set completion, automatic rest timer, session summary.
- Nutrition: daily diary, products with provenance, portioned recipes.
- Progress: time-filtered activity, strength, body measurements, muscle distribution, summary.
- Settings: targets, timezone, account, JSON backup and CSV export.

## Durability and sync
API writes are authoritative. Workout updates use an optimistic revision and transaction token so stale devices cannot silently overwrite set data. Multi-record writes are batched. Passive screens refresh on focus and periodically; active editors are not overwritten. Forms retain input on save failure. Sample mode is isolated, labelled, memory-only, and never writes into live accounts. A new account starts with an empty history and a small editable exercise catalog.

The PWA manifest and icons support installation where available. The service worker only caches static fallback resources; it never caches authenticated HTML or API responses. Live logging requires a connection. Exports include schema version and sample-data status. Import/restore UI, voice parsing, barcode reading, wearables and AI guidance remain future work; structured record interfaces permit adding them later.

## Status
UI, data model, provider adapter and core workflows implemented. Supabase connection required for actual account login and end-to-end cloud verification. Browser preview infrastructure was unavailable, so device screenshots and live interaction QA could not be completed in this environment. Do not call the application production-ready until account setup and real device checks are complete.
