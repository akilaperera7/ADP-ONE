# ADP One — START HERE (incoming agent)
Current operating brief, 27 November 2026. Read this and AGENTS.md first. Do not load every historical handover. The current release is mobile only; restore daily tracking urgently.

## First execution pass
1. Verify access to private GitHub repository akilaperera7/ADP-ONE. Default main is policy/accepted releases, NOT the working app. Fetch develop and record its current SHA; use a fresh feature branch. Never reset or force-push existing branches.
2. Read PROJECT-PREFERENCES.md and the active release gate at the top of docs/recovery/ROADMAP.md. For visual work, also read docs/recovery/DESIGN-FUNDAMENTALS.md and the relevant exact Figma nodes. For execution, read docs/recovery/ARCHITECTURE-AND-STAGING.md. Do not ask for preferences already recorded.
3. Confirm the execution environment can actually clone/edit, run commands and open a browser. GitHub connector read/write alone is not proof of local execution or deployment capability. Verify Figma and hosting access separately. If one is unavailable, report it once and continue independent safe work; do not invent outputs or ask the owner to repeat known context.
4. Establish a baseline before edits: Node 24, pnpm 11.25.0, frozen install, typecheck, tests and build; capture representative mobile screens at 390×844 with synthetic data. Compare the source and hosting revisions before applying any prior patch. Previous QA was historical; do not claim it as fresh.
5. First resolve shared shell and blocking mobile logging issues. Work in small increments. If coordinating agents, use one integration lead, one common base SHA, nonoverlapping files or explicit ownership, reviewed PRs and a recorded handover. Do not launch six redundant whole-codebase audits.
6. Recover existing private hosting access in parallel with independent safe fixes. Do not create replacement production services or switch to a public preview. Confirm private audience and isolated staging before writes. The live hosting revision and real device acceptance are NOT verified. Never ship synthetic-only preview as the tracking app.
7. Release only after the gates below; update the roadmap with actual results and leave the next agent one clear next task.

## Nonnegotiable decisions
- One existing app; two separate users; retain data, account ownership, auth, Supabase, D1, R2 and local storage compatibility. No production reset, destructive migration, secret/personal data commit, unapproved public deployment, or reimport of retired personal provisioning scripts.
- Mobile now; desktop/tablet, optional features and unrelated refactors deferred. Approved Figma exact appearance remains the target. Nonblocking visual gaps may be proposed for later only with owner acceptance.
- Bottom dock: 358×64 reference, 24px approved solid glyphs, no visible text even active, no raised disc or selection background. Academics | Financials | Home | Training | Calendar; Home center; active cyan #56E5E9, inactive #B4BDC5; keep accessible names and aria-current. Habit detail has no dock.
- SF Pro/SF Pro Rounded on iOS, Inter fallback; dark charcoal #10121B, shared cards #1C2130, primary text #F4F5FD. Training alone uses violet Ultra Ego design; no face portraits. Existing approved L Prism board 79:3727 is fallback authority until a new logo is explicitly approved. Do not interpret historical ribbon preference as approval of a new logo.
- Nutrition: use compact D 133:4234 plus lower scroll 139:4420; paired hydration/micronutrients, no duplicate summary, food diary 72:2998 immediately visible on entry. Older 7:1056 is supporting reference only when compatible. Tasks/Habits and Settings: use current integrated frames, not archived alternatives. No bank sync or AI study assistant.
- Source of truth: latest owner decision > this brief and dated active requirements > approved Figma for visuals (shared approved boards override older embedded shell) > current Git source for behavior > historical notes. If an unresolved contradiction materially affects appearance or safety, flag precisely; otherwise use current retained reference and keep change reversible.

## Quick source map
- app/page.tsx: app entry; components/fitness/: module UI and shared navigation; app/globals.css: shared style entry; lib/fitness/: logic, validation, storage and auth.
- db/schema.ts and drizzle/: schema/migrations (inspect live migration state, never assume).
- package.json and pnpm-lock.yaml: dependencies; scripts/qa/, tests/, local-preview/: verification. See architecture doc for exact commands.
- .env.example, local-preview/.env.example: blank environment templates. .openai/hosting.json: previous hosting identity (not proof of access). public/staging-revision.txt: historical only.
- Figma index 23:2412; DESIGN-FUNDAMENTALS.md and FRAME-REGISTER.csv map current references. Archive 190:4490, comparisons 190:4491, desktop/tablet 190:4492 excluded from mobile scope.

## Release acceptance (no invented results)
Record actual PASS / FAIL / NOT RUN for each: build/typecheck/tests; authenticated persistence and reload; account switching and negative cross-account reads/writes; legacy data, retries and rollback; food/workout/finance/study/tasks/habits/calendar create/edit flows; mobile keyboard, safe areas, navigation and matched Figma captures; private hosting and exact revision; physical iPhone Safari. For daily use, confirm intended real-user records are available through authorized live services after staging checks and explicit release approval, not just mock data. Never use real data for destructive tests. Owner acceptance is separate from technical QA. Report blockers and provide verified link only when actually available.

## Handover after each increment
Record base and final SHA, branch/PR, scope, changed files, Figma node IDs, actual checks, visual evidence, open issues, deployment status, one next task. Save durable evidence links. A later agent should not need the chat. Use historical recovery documents only if a concrete missing dependency requires them.
