# ADP One local staging

On Windows x64 extract the complete ZIP, then open **Start-Staging.cmd**. It opens the integrated app in your default browser at http://127.0.0.1:8374. Keep the console open. Close it to stop. The included Node runtime, compiled JavaScript, fonts and images support offline startup. The portable preview uses sample records in the browser tab. The API and recovery tests use a separate, disposable database with synthetic accounts.

For interactive account testing, open **Start-Account-Staging.cmd**. Pick account A or B at http://127.0.0.1:8375/staging-accounts. Use this same page in a second tab to switch accounts. This mode runs the compiled Worker and all migrations on disposable local D1 with a simulated identity provider. Hydration and recovery use local D1. The food diary uses a separate in-memory simulation of the nutrition data service for each account. Data lasts until the console closes. Both local modes include their runtime dependencies. Hosted sign-in, delivery of push messages and phone widgets need separate staging services or a signed device build.

To rebuild from source, use Node 24 LTS and pnpm 11.25.0. From the extracted directory run:

```powershell
pnpm install --frozen-lockfile
pnpm exec tsc --noEmit --incremental false
node --test tests/*.test.mjs
pnpm run build
node scripts/qa/test-worker.mjs
node scripts/qa/package-shell.mjs
node local-preview/verify.mjs
```

The first dependency installation needs registry access. The environment template is for a separate staging account. Leave staging credentials blank for the portable preview. Do not enter personal records into the sample workspace.

The acceptance package records the tested Git revision, screenshots and platform coverage. Work with the Git bundle to resume development. To roll back the local preview, close its console and open the prior package in a separate directory. Reuse the old version only for disconnected preview. Version 2 is required for authenticated finance and course writes.
