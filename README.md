# ADP One ChatGPT drafts

Candidate dd242fe3a1dea0cefaffaf7c40f072e9d60abba8, based on the live source plus assets at 49374efc907b31c0e25948918219fcd887d2a9ba. This package awaits separate live deployment approval.

On iPhone, sign in to your own ADP One account and open **Settings → Integrations → ChatGPT drafts**. Select the module and date. To ask ChatGPT about records, prepare a selected export and copy only the records you want to share. For a write, copy the draft template and the listed field instructions. Describe one record to ChatGPT. Ask it to fill in the details, keep the draft ID, ask about missing values, and use only IDs from the export. Paste the resulting JSON, review the target account and resolved record references, then confirm. The saved ID and date appear after the authenticated API confirms persistence. If a response is interrupted, retry the same draft ID. Copying an export or a receipt into ChatGPT is always manual.

| Module | Selected export | Additive draft |
|---|---|---|
| Nutrition | Dated food diary with macros and provenance, plus saved food and recipe references | Log a saved food or recipe with quantity and meal. Existing recipe or food estimates keep their provenance. Add a new estimated food through the normal nutrition UI before logging it here. |
| Hydration | Dated entries in millilitres | One intake in whole millilitres |
| Training | Dated workouts and exercise references | Completed workout with sets, reps and kilograms |
| Weight | Dated measurements | One body-weight reading in kilograms |
| Financials | Dated transactions and local account references | Income or expense to an existing account in EUR cents |
| Academics | Dated study sessions | One manual study session with explicit timestamps and seconds |
| Calendar | Personal calendar events starting on the selected date | One same-day, non-recurring personal event |
| Tasks | Tasks created on the selected date | One new incomplete task |
| Habits | Dated logs and habit references | One value for an existing habit and date |

Exports are capped per module. Existing records that conflict with a draft must be resolved through the application UI. Reuse the same draft ID for retries. Each founder uses a separate ADP One session.

OpenAI documents full external MCP writes for managed workspaces on the web. Personal Sites-hosted plugins are documented, but direct personal sharing with a second founder is unavailable, and actual iPhone tool execution and Sites allowance were unverified. This package implements manual ChatGPT handoff. It contains no hosted plugin, external API credentials, or direct connection from ChatGPT to ADP One.

## Artifact and deployment

Verify the archive SHA-256, extract it, verify the per-file SHA-256 manifest and read `dist/client/staging-revision.txt`. After separate approval, use the authorized owner-local Wrangler 4.92.0 session to upload a Worker version from `dist/server/wrangler.staging.json`. Compare active bindings and the asset router before activation. Preserve the existing D1, Supabase publishable-key binding, exact origin, application ingress, invite-only flag, workers.dev route and disabled previews. No migration is needed. Retain the active Worker version for rollback. Run hosted synthetic account smoke and physical iPhone Safari/Home Screen acceptance after the approved cutover.
