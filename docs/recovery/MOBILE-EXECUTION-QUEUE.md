# Mobile execution queue — current release
Read START-HERE.md, AGENTS.md and latest AGENT-MINUTES.md first. This is the operational queue; ROADMAP.md is supporting backlog. One task at a time unless assigned nonoverlapping scope. Status below is initial, not fresh QA. Latest minutes and actual source supersede it.

## M00 — Baseline and access (integration lead)
- Clone existing private repository with authorized GitHub credentials. Never paste tokens into chat or URLs. In a fresh disposable checkout:
  ```sh
  git clone https://github.com/akilaperera7/ADP-ONE.git
  cd ADP-ONE
  git fetch --all --tags
  git switch develop
  git pull --ff-only origin develop
  git rev-parse HEAD
  git status --short
  git switch -c fix/mobile-shell
  node --version
  pnpm --version
  ```
- If checkout already exists, inspect current branch, remote, status and preserve uncommitted work first. Never reset it. Use unique branch name if fix/mobile-shell exists.
- Match Node 24 and pnpm 11.25.0, then run frozen install, typecheck, Node tests and build exactly as in ARCHITECTURE-AND-STAGING.md. Record exit status and baseline failures, not just whether commands launched. Use documented local preview and synthetic data.
- Check Figma file access and existing private hosting access separately. If no execution environment, report precisely and do not pretend edits were tested. Continue safe source review if possible. If no hosting, proceed local work, but do not claim release.

## M01 — Fix the live shared mobile navigation (first code task)
- Inspect app/page.tsx -> components/fitness/app.tsx -> mounted OneApp in components/fitness/one.tsx. The old FitnessApp shell below the exported wrapper is NOT the live target. The actual dock is nav.one-tabbar in one.tsx; do not fix .mobile-dock in the legacy shell instead.
- The inspected baseline c59afdf0 contains <small>{label}</small> in the actual dock and class v2-home-tab. Preserve navigation destinations and route guards; remove visible dock text, provide aria-label for each button, retain aria-current. Do not remove labels from desktop sidebar, headings or back buttons.
- Inspect app/layout.tsx stylesheet import order and all .one-tabbar / .v2-home-tab / .dock-glyph rules. In particular app/adp-one.css, adp-one-refined.css, redesign-v2.css, staging-polish.css, figma-mobile.css have competing historical rules. Correct the effective mobile rules without broad global rewrites or piling on unchecked !important overrides. Preserve desktop/tablet CSS behavior.
- Existing SVG masks: public/assets/nav/{academics,financials,home,training,calendar}-neutral-currentcolor.svg; verify actual shapes against approved Figma 76:3340 and reuse if correct. No generic substitute icons.
- Acceptance at 390×844: capsule 358×64, radius 25 reference, glyph 24×24, five equal tabs centered vertically, no visible labels, raised center disc, selection fill/outline/glow or displaced selected button. Dark active #56E5E9, inactive #B4BDC5. Preserve safe areas, 44px minimum usable targets, accessibility labels, account state, Back/course unsaved guards and dockless habit detail. Compare all five active states; test Home links to Nutrition and Tasks. Do not remove real preview/offline/error warnings to match mock data. Verify light theme where existing support applies.
- Run baseline checks again and capture actual screenshots. Commit isolated patch, open PR to develop, append minutes. If already fixed by a newer commit, verify and move to next task instead of redoing it.

## M02 — Core daily tracking and blocking mobile discrepancies
Use exact Figma IDs and existing behavior; each subtask may be assigned separately. Verify latest source before changing.
| Task | Entry / source starting point | Figma | Required journey |
| --- | --- | --- | --- |
| M02a Nutrition | one.tsx -> one-nutrition.tsx | 133:4234,139:4420,72:2998,72:3029,93:3504,142:4411 | Open diary immediately, add/edit/delete food, portion/meal, hydration; totals and persistence; no duplicate summaries |
| M02b Training | one.tsx -> figma-mobile-training.tsx / workout.tsx / progress.tsx | 7:908,7:967,10:1211,123:3994 | Start/log/finish workout, weights/reps, history, volume then strength then muscle distribution, cardio |
| M02c Academics | one.tsx -> figma-mobile-academics.tsx / course-v2.tsx | 7:345,10:1076,27:2597,16:1552 | Course notes compact list, edit/unsaved guard, log study and timer, exam/topic access |
| M02d Financials | one.tsx -> finance-v2.tsx | 3:263,16:1602,93:3476,10:1522 | Income/expense/transfer, account balances, edit/delete, category selection and validation |
| M02e Daily hub | one.tsx -> figma-mobile-home.tsx / redesign-panels.tsx | 10:664,10:783,10:913,146:4467,151:4449 | Home links, tasks/habits add/complete, detail back navigation, history and body weight |
| M02f Calendar & Settings | one.tsx -> career.tsx / settings-hub.tsx | 7:578,10:1842,10:1964,7:1236 | Event create/edit, day/week/month, midnight overlap; settings and account actions |
These file names are starting points, not permission to edit unrelated code. Read imports and trace actual rendered path. Preserve current data contracts. Fix blocking usability/functional issues first; nonblocking differences listed separately for owner approval. Test shared changes across affected modules.

## M03 — Integrated release validation and private hosting
Integration lead and backend owner. Use fresh candidate from develop after reviewed merges. Verify two isolated synthetic accounts: positive and negative reads/writes, reload, account switching, stale/duplicate retries, legacy compatibility, upload authorization and backup/restore. Test relevant daily flows and run documented build/typecheck/Worker checks. Confirm actual private hosting project, audience, configured services and migration state; no destructive action or production data testing. Deploy isolated staging only when authorized; record exact revision, verified URL, results and rollback. Obtain physical iPhone Safari acceptance (owner may perform it); browser emulation does not count. Obtain explicit release acceptance before any production switch or main merge. Verify authorized real-user data access for actual daily use; distinguish staging from production. No public deployment, invented URLs or mock-as-live substitution.

## Stop rules
- Missing permission, credential, live schema, data isolation, or unresolved destructive change: stop that action; report exact blocker and continue unrelated safe tasks.
- Missing approved frame: inspect current retained reference and shared rules; do not invent a new design. If material ambiguity remains, ask one specific question.
- Failing test: investigate regression; do not delete/disable tests to pass. Mark FAIL/NOT RUN honestly; do not release a blocking failure.
- Do not re-open closed work unless regression/evidence warrants it. No desktop/tablet expansion or speculative features.
- End every task with AGENT-MINUTES.md entry (completed, partial or blocked), PR/commit and one next action. Do not end after a plan if execution is possible.
