# Architecture and private iPhone staging

The entry point is the React application under `app/`. Hash navigation selects the modules under `components/fitness/`. Shared selectors, validation, persistence and account checks live in `lib/fitness/`. Vinext compiles the application to static assets and a Cloudflare Worker. The release target is private HTTPS, with 390 × 844 as the primary layout.

| System | Ownership and recovery boundary |
| --- | --- |
| Supabase | Auth verifies identity. The nutrition Data API uses a user token and a publishable key under row-level security. Read `docs/nutrition-storage.md` for legacy D1 meal compatibility. Live schema, policies and provider configuration require independent verification. |
| Cloudflare D1 | Inspect `db/schema.ts` and the 21 ordered SQL files in `drizzle/`, from 0000 through 0020. These cover fitness, academic, calendar, hydration, account recovery, projects and private-file metadata. Migration files describe intended structure. Production migration state is unknown. |
| Private files | The course upload API uses D1 metadata and R2 objects. Verify scanner binding and clean-file download authorization in staging. Read `lib/fitness/private-files.ts`. |
| Client | Browser storage includes account-scoped drafts and retry state. Authenticated records require owner checks. Test old documents, stale writes, account switching, duplicate retries, backup/restore and reload. |
| Configuration | `.env.example` and `local-preview/.env.example` contain blank account settings. Supply staging-only values through the hosting provider. The recovered hosting manifest identifies a previous project. Never repoint it to a production database for testing. |

## Reproduce the tested local setup

Use Node 24 and pnpm 11.25.0. Run these from the application root on a disposable checkout.

```sh
pnpm install --frozen-lockfile
pnpm exec tsc --noEmit --incremental false
node --test tests/*.test.mjs
pnpm run build
node scripts/qa/test-worker.mjs
node scripts/qa/test-project-files.mjs
node scripts/qa/package-shell.mjs
node local-preview/serve.mjs
```

Open http://127.0.0.1:8374 locally. Use `node local-preview/serve.mjs --accounts` in a separate session after stopping the first server for the simulated account chooser. For visual replay, set `ADP_BASE_URL` to the local server, `ADP_CHROMIUM` to a Chromium executable and `ADP_CAPTURE_DIR` to an evidence directory. Run `python scripts/qa/agent03_progress_diary.py` with Python Playwright installed. The historical Windows instructions reference packaged runtime binaries outside the source archive.

## Hosted handoff

Recover access to the existing private staging project identified in `.openai/hosting.json`. Verify audience, source revision, provider configuration and isolation of D1, R2 and Supabase. Compare its source to the recovery checkpoint, retaining any newer work on a branch. Prepare an archive from an exact reviewed Git commit. Run migrations only on the isolated staging database after inspecting its current schema version. Publish privately and record the deployment version, commit, URL and access policy. Verify denial for a signed-out visitor, login and isolation for two test users, persistence on Safari reload, safe areas, software keyboard, Home Screen navigation and notification permission flows. Test rollback by selecting the previous private staging build. A rollback of source must preserve stored records.

The bundled `public/staging-revision.txt` is a historical marker. Verify the live deployment through the hosting service before attributing a revision to it.
