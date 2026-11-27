# ADP One — instructions for AI agents and developers

## Start here
This is an existing private application, not a greenfield project. The canonical source is the `develop` branch of https://github.com/akilaperera7/ADP-ONE. `main` is reserved for accepted releases; do not mistake its initial policy-only tree for the application. Start from the latest verified remote `develop` commit, fetch all refs, and create a feature branch. Preserve `recovery-2026-11-26` as a rollback reference.

## Immediate mandate: mobile release only (27 November 2026)
The owner needs daily tracking restored urgently. Focus execution on the existing iPhone app and private HTTPS Safari release. Follow the release gate at the top of the roadmap. No desktop/iPad-specific polish, new optional features or unrelated refactors until the owner has accepted the usable mobile release. Keep existing nonmobile code intact. Prioritize safe working logging, account isolation, record persistence and blocking mobile design/usability defects; document nonblocking cosmetic differences for owner acceptance rather than treating them as silently approved. Do not claim a deployed app without a verified link and revision.

## Context-efficient onboarding

Read [START-HERE.md](START-HERE.md), the latest [AGENT-MINUTES.md](AGENT-MINUTES.md) entries and the [mobile execution queue](docs/recovery/MOBILE-EXECUTION-QUEUE.md). Start with the first open assigned task, not a new plan. M00 baseline precedes M01 shared shell; subsequent tasks follow verified progress. This overrides outdated sequencing in historical documents.

Read [PROJECT-PREFERENCES.md](PROJECT-PREFERENCES.md) and the [current roadmap](docs/recovery/ROADMAP.md) first. These are the compact owner context and task register. Do not re-read every historical archive at the start of each session.

Load additional documents only as needed:
- [README](README.md) and [architecture, setup and staging](docs/recovery/ARCHITECTURE-AND-STAGING.md) for setup, implementation and testing.
- [Full project requirements](docs/recovery/PROJECT-INSTRUCTIONS.md) for product scope and acceptance.
- [Figma frame register](docs/recovery/FRAME-REGISTER.csv) and relevant approved Figma nodes for visual work.
- [Continuation instructions](docs/recovery/CONTINUE.md) and [recovery audit](docs/recovery/RECOVERY-AUDIT.md) for missing history, old patches or staging recovery.

After the initial read, inspect changed commits and the relevant files rather than repeatedly loading the full project. Update the preference summary when the owner approves a new decision, and update the roadmap and handover when progress changes. Avoid asking the owner to repeat documented preferences.

## Design and product
For any visual implementation, first read [consolidated design fundamentals](docs/recovery/DESIGN-FUNDAMENTALS.md). It contains measured Figma color values, typography, card geometry, glass gradients, approved navigation and branding, and mobile interaction references. The exact approved frame overrides generalized measurements. Do not use the archived comparison boards as active implementation targets.


Canonical Figma: https://www.figma.com/design/9GV08r2CopoN9JTdmjFVVJ?node-id=23-2412. Use the approved frame for each screen and compare actual screenshots at 390 × 844. Do not invent a replacement design. Keep Home centered and the navigation order Academics, Financials, Home, Training, Calendar. The bottom dock is icon-only with no visible text, including active tabs; retain accessible labels and current-page semantics. Training alone uses the violet artwork. Nutrition and Tasks/Habits remain accessible from Home. Preserve all existing functional modules. Latest explicit owner instructions override historical documentation.

### Figma reference cleanup (27 November 2026)
The original page now has three separate non-active sections: archived drafts 190:4490, historical comparison boards 190:4491, and deferred desktop/tablet 190:4492. Do not implement or count these as mobile release requirements. The frame register now marks their status, including nested comparison variants. Node IDs are preserved.
Start from index 23:2412, current Home 10:664, Academics 7:345, Financials 3:263, Training 7:908, Calendar 7:578, Tasks/Habits 10:783 and 10:913, Settings 7:1236. Nutrition 7:1056, compact layout D 133:4234 and lower scroll 139:4420 are all retained because they contain complementary or potentially overlapping approved references; resolve exact screen details against the latest decision before changing it. Do not substitute archived alternatives. Settings comparison A remains recoverable within the historical board, and the integrated Settings frame is retained. Retained does not mean every state is approved or implemented. Approved navigation 76:3340 now explicitly specifies icon-only; branding 79:3727 and typography 86:3409 remain intact. No new logo approval has been established.

## Development
Use Node 24 and pnpm 11.25.0 for the documented QA setup. The source uses React, Vinext, Cloudflare Worker/D1/R2 and Supabase; consult the architecture document before changes.
- `pnpm install --frozen-lockfile`
- `pnpm exec tsc --noEmit --incremental false`
- `node --test tests/*.test.mjs`
- `pnpm run build`
- Run the relevant Worker, private-file, local preview and screenshot checks described in the architecture document.
- Use synthetic accounts and records. Never commit secrets, personal records, database dumps, private imports or local runtime configuration. Use blank environment templates. Never reset live data or run unapproved production migrations.
- Before applying a recovered patch, verify its absence by content and revision; do not duplicate integrated work.
- Use feature branches and reviewed pull requests into develop. Do not force-push, delete rollback refs, or merge into main without release acceptance.

## Handover and status
Every completed or blocked task, merge and deployment requires an append-only entry in AGENT-MINUTES.md using its template. Read the latest version before appending; integration lead must preserve concurrent entries and land minutes on develop. Every change must include the base and final commit, scope, changed files, Figma node IDs where relevant, decisions, actual test results, comparison evidence, remaining limitations and integration instructions. Keep large evidence in durable access-controlled storage and link it in the handover. Record the exact deployed SHA and access policy for any staging deployment. Do not claim tests or visual acceptance without evidence.
The recovery audit documents historical evidence and missing packages. Private HTTPS staging, physical iPhone Safari acceptance and full Figma fidelity remain open unless independently verified and recorded in a newer handover. Prioritize the roadmap; do not treat a successful build as acceptance.

GitHub is the source of truth for code, Figma for approved visual design, and access-controlled shared storage for historical evidence. Access to this private repository must be granted by its owner; repository access does not automatically grant access to Figma, staging, or database providers.

## External design skills — ADP One rules

- Approved Figma frames and owner decisions take precedence over external design guidance.
- Use Frontend Design and Anti-Slop for refinement, accessibility and quality assurance.
- Preserve the approved Liquid Glass design system, typography, icons and navigation.
- Preserve the exclusive Ultra Ego theme in Training.
- Do not introduce new visual identities or unnecessary animations.
- Verify mobile layouts at 390x844 and 320x844.
- Require actual screenshot comparisons and functional regression testing.
- Never expose credentials, personal records or database secrets.
- Do not automatically execute third-party scripts, hooks or installers.
- Do not install Taste Skill until its security review is complete.
- Use Anti-Slop during development and for final quality review without overriding approved designs.

