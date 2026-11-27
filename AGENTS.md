# ADP One — instructions for AI agents and developers

## Start here
This is an existing private application, not a greenfield project. The canonical source is the `develop` branch of https://github.com/akilaperera7/ADP-ONE. `main` is reserved for accepted releases; do not mistake its initial policy-only tree for the application. Start from the latest verified remote `develop` commit, fetch all refs, and create a feature branch. Preserve `recovery-2026-11-26` as a rollback reference.

Read, in order:
1. [README](README.md)
2. [Continuation instructions](docs/recovery/CONTINUE.md)
3. [Project requirements](docs/recovery/PROJECT-INSTRUCTIONS.md)
4. [Recovery audit](docs/recovery/RECOVERY-AUDIT.md)
5. [Roadmap and acceptance register](docs/recovery/ROADMAP.md)
6. [Architecture, setup and staging](docs/recovery/ARCHITECTURE-AND-STAGING.md)
7. [Figma frame register](docs/recovery/FRAME-REGISTER.csv)

## Design and product
Canonical Figma: https://www.figma.com/design/9GV08r2CopoN9JTdmjFVVJ?node-id=23-2412. Use the approved frame for each screen and compare actual screenshots at 390 × 844. Do not invent a replacement design. Keep Home centered and the navigation order Academics, Financials, Home, Training, Calendar. Training alone uses the violet artwork. Nutrition and Tasks/Habits remain accessible from Home. Preserve all existing functional modules. Latest explicit owner instructions override historical documentation.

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
Every change must include the base and final commit, scope, changed files, Figma node IDs where relevant, decisions, actual test results, comparison evidence, remaining limitations and integration instructions. Keep large evidence in durable access-controlled storage and link it in the handover. Record the exact deployed SHA and access policy for any staging deployment. Do not claim tests or visual acceptance without evidence.
The recovery audit documents historical evidence and missing packages. Private HTTPS staging, physical iPhone Safari acceptance and full Figma fidelity remain open unless independently verified and recorded in a newer handover. Prioritize the roadmap; do not treat a successful build as acceptance.

GitHub is the source of truth for code, Figma for approved visual design, and access-controlled shared storage for historical evidence. Access to this private repository must be granted by its owner; repository access does not automatically grant access to Figma, staging, or database providers.
