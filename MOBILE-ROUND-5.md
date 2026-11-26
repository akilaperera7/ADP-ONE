# ADP One — Mobile Round 5 (cumulative package)

## Start here
Extract this archive into a new folder, e.g. C:\ADP-Mobile-R5. Keep the previous folder for rollback. Double-click Start-Staging.cmd to inspect the prebuilt preview at http://127.0.0.1:8374. No package install is needed for that preview. Capture-Screenshots.cmd is mobile-only. Do not enter private records into the disconnected sample workspace.

This archive includes the original portable package and all previous patches, including Round 4. Desktop/tablet source is retained; no work was performed on those layouts in Round 5.

## New source changes (not yet compiled)
- Financial sample records are session-scoped, validated on read/write, and restored when reopening Financials within the same tab. Home's budget ring reads the same sample record. No preview document is loaded for an authenticated account.
- Financials gates editing until its document loads successfully, prevents overlapping saves, validates responses, and ignores stale async results after the account/mode changes. Existing server-side revision conflict checking is preserved.
- Course detail follows the actual course hash and isolates editor state across courses/accounts. Topics, saved notes and resource links survive returning to the course in the same sample tab. Failed submissions keep input; saves are serialized; progress is computed from topics. Unsaved notes are retained while switching course tabs but not guaranteed across leaving a course or closing the browser. Existing authenticated endpoints are retained.
- No new live tables, migrations, data exports or production configuration changes. Existing source and assets are retained.

## What actually runs
The prebuilt client is still the original JavaScript at commit 15c3dd8, with cumulative CSS/preview tooling updates. Round 4 and Round 5 TypeScript changes require a dependency-installed rebuild. Do not mistake the prebuilt sample browser for a test of new source logic. A full build/typecheck and browser interaction tests are outstanding because the pinned dependencies are absent and the registry DNS lookup failed in this environment. Do not deploy this archive.

## Verification in this session
- PASS: actual TypeScript compiler transpilation of all four changed source modules (syntax only).
- PASS: tests/preview-documents.test.mjs, including validated preview restoration, separate course keys, malformed storage, URL validation and storage failures.
- PASS: node local-preview/verify.mjs, including all 16 entry assets, matching source/preview CSS, disconnected API, blocked writes/service worker/traversal.
- NOT RUN: original five dependency-requiring regression suites, full typecheck, rebuild, physical iPhone and authenticated end-to-end tests. Previous browser sandbox navigation restriction still applies; no new screenshots claimed.

## Rebuild gate
Use the original locked dependency set (package.json, pnpm-lock.yaml) in an authorized development environment. See WINDOWS-START-HERE.md, Editing and rebuilding. No live credentials are needed for demo development. Use a fresh checkout with no production credentials. Do not replace the prebuilt preview's asset hashes with guessed filenames. The new source must be rebuilt and served in a supported test environment before running the new interactions. The isolated preview server is read-only with respect to account services.

## Next mobile work
After a successful source rebuild: run the regression suites and the existing mobile finance interaction check, exercise course tabs/notes/topic/resource saves across navigation and failure, and inspect nutrition editors and calendar forms. Native notifications and production recovery remain separate release gates. Production D1 lacks verified finance_documents/course_documents tables; do not auto-migrate or claim authenticated persistence until confirmed with the hosting owner.
