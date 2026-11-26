# ADP Fitness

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
