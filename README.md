# ADP One

Private, iPhone-first personal management application integrating Home, Academics, Financials, Training, Nutrition, Calendar, Tasks/Habits and Settings.

## Actual mobile screenshots

[View the mobile screenshot gallery and tested version](docs/recovery/MOBILE-SCREENSHOTS.md). Captures use the running disconnected sample app, not Figma mockups. The gallery records its source revision and verification limitations.

## Start here

**Incoming agents:** read [START-HERE.md](START-HERE.md) and [AGENTS.md](AGENTS.md) and the latest [agent minutes](AGENT-MINUTES.md) before other documents. Follow the [mobile execution queue](docs/recovery/MOBILE-EXECUTION-QUEUE.md). Current release is mobile only; older starter documentation below is historical, not current requirements.

- [Continuation instructions](docs/recovery/CONTINUE.md)
- [Project requirements](docs/recovery/PROJECT-INSTRUCTIONS.md)
- [Recovery audit](docs/recovery/RECOVERY-AUDIT.md)
- [Outstanding work and acceptance criteria](docs/recovery/ROADMAP.md)
- [Figma frame register](docs/recovery/FRAME-REGISTER.csv)
- [Architecture and staging](docs/recovery/ARCHITECTURE-AND-STAGING.md)
- [Canonical Figma design](https://www.figma.com/design/9GV08r2CopoN9JTdmjFVVJ?node-id=23-2412)

## Branch policy

- `develop`: integrated development. Start new changes on feature branches from this branch.
- `recovery-2026-11-26`: recovered Commander snapshot; preserve as a rollback reference.
- `main`: accepted releases only. The initial branch contains repository policy, not an accepted application release.

The current development tree is not yet an accepted release. Visual fidelity, private staging deployment and physical iPhone acceptance remain open. Do not treat a successful build as visual approval.

Preserve existing accounts and records. Never commit credentials, private environment files or production data. Use isolated synthetic fixtures. Compare screenshots against approved Figma at 390 × 844 and save the exact tested revision with every handover.

## Historical starter documentation

The following original ADP Fitness documentation is retained for provenance and may describe an older feature set. Consult the current recovery architecture and roadmap before relying on its status claims.

A responsive personal fitness application for workouts, nutrition, body measurements and progress, with a light frosted visual theme.

The preview contains clearly labelled sample data. It does not save personal records until an independent account provider is connected.

## Account connection

1. Connect a user-owned Supabase project with email/password authentication enabled.
2. Configure the Site runtime variables SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY using the project's public URL and publishable key. Do not use a service-role key.
3. Set APP_ORIGIN to the final deployed Site origin. Configure the same origin as the Supabase Site URL and allowed email redirect destination.
4. Configure email confirmation and delivery in Supabase. Sign up, confirm the email, then sign in from the app. No app-owned passwords are stored.
5. Validate login/logout and record persistence on two devices before using this as the primary health-data store.

The hosting audience is owner-private by default. The hosting access gate is separate from the independent fitness account. External access without the owner account requires a deliberate hosting-access change by the owner.

## Architecture and verification

See ARCHITECTURE.md for relational structure, ownership and snapshot decisions. See QA.md for passed checks and pending live tests.

Development uses the bundled Vinext/Sites workflow and the existing pnpm lockfile. Database migrations are generated from db/schema.ts. Do not modify an applied migration. Add new schema changes using drizzle-kit.

JSON export contains the complete structured workspace with a schema version. CSV export supports individual record categories. CSV text values are protected against spreadsheet formula injection.

Future work: password-recovery UI, import/restore, voice and conversational entry parsing, barcode and label scanning, wearable integrations and more advanced analysis. Do not imply these capabilities are already enabled.
