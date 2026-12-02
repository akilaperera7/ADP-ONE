# ADP One — live agent minutes
Append a short entry after EVERY completed or blocked task, before ending the session, and after any merge/deployment. This is the durable cross-account memory. Never overwrite previous entries; resolve concurrent edits by re-reading the latest file and appending. Do not include credentials, personal records, raw production logs or invented results.

## How to use
- Incoming agent: read the latest entries first, plus START-HERE.md. Verify any claimed SHA against GitHub and open tasks against the current tree.
- During work: record an in-progress entry only when claiming a task to prevent collision; include owner and branch. On completion or blocker append the outcome. Do not count a plan as implementation.
- Each entry is concise (roughly 10–15 lines). Link detailed evidence/PR rather than pasting entire logs. If a docs-only commit follows a code commit, record the code SHA separately; no need to predict the minutes commit's own SHA.
- Integration lead updates this file on develop through a reviewed docs update or PR; other agents may propose entries on their feature branches. If access is read-only, return the exact entry to the lead and explicitly say it was not saved. Never force-push or overwrite concurrent minutes.

## Entry template
### YYYY-MM-DD HH:MM Europe/Rome — Agent XX / task ID
- Status: CLAIMED / COMPLETED / PARTIAL / BLOCKED / MERGED / DEPLOYED
- Task and scope:
- Base SHA / branch / final code SHA / PR:
- Completed (actual changes):
- Files modified:
- Figma IDs and decisions:
- Checks (PASS / FAIL / NOT RUN, with evidence links):
- Data/security impact:
- Unfinished work / exact blocker:
- Deployment URL + verified SHA (or NOT DEPLOYED):
- Next action / responsible agent:

## Entries
### 2026-11-27 — Handover supervisor / documentation consolidation
- Status: COMPLETED (documentation only)
- Base: c59afdf0; prior consolidated handover b64228b1.
- Completed: private repository confirmed, mobile-only priority, Figma archive and measured design foundations, icon-only dock instructions; incoming-agent execution contract.
- Current known state: live application source is OneApp, not the legacy FitnessApp shell; app implementation still has dock label markup and competing CSS. This is the next bounded code task.
- Checks: GitHub source and documents inspected; build, runtime, live hosting and physical Safari NOT RUN in this handover.
- Data/security impact: no database changes. No private records added.
- Deployment: NOT DEPLOYED / existing hosted SHA unverified.
- Next action: claim M01, verify local baseline and correct the shared mobile dock; verify hosting access separately.

### 2026-12-02 02:12 Europe/Rome — Codex / mobile measurement dialog
- Status: COMPLETED for local implementation and QA. Physical iPhone Safari acceptance remains open.
- Task and scope: Weight and Body Measurement logging and shared mobile fitness dialog containment.
- Base / branch / code: `2c01d993c1d05da91df1a8ed91762d8bfc07fb02` / `fix/mobile-measurement-dialog` / `62f462bf5ad8a0a75af90a01548010688cd72ec7`. [Draft PR #47 into develop](https://github.com/akilaperera7/ADP-ONE/pull/47).
- Completed: Mobile dialog uses safe-area insets in the visual viewport for centering and height. Measurement fields scroll above a fixed action row whose surface follows the theme. The focused field stays visible on viewport shrink.
- Files: `app/staging-polish.css`, `components/fitness/common.tsx`, `components/fitness/settings.tsx`, `scripts/qa/measurement-dialog.py`, roadmap and these minutes.
- Figma: Body weight / Log weight reference 19:1702. This was a containment and interaction repair to the existing editor. Exact Figma comparison remains open.
- Checks: PASS build, TypeScript, 95 Node tests, local Worker and private-file checks. PASS WebKit and Chromium at 320, 390, 402 and 430 px for keyboard-closed and simulated keyboard-open states, safe areas, both themes, overflow, measurement create/edit/reload/cancel, Calendar event and Finance budget dialogs. Screenshot and log bundle delivered in the task conversation as `adp-measurement-evidence.zip`.
- Data and security: Existing save and validation path preserved. Testing used disposable local accounts and D1. No production data changes or new paid services.
- Deployment: NOT DEPLOYED. No changes to main.
- Next action: Review #47, verify the existing private HTTPS staging bindings, deploy the reviewed commit there and run the physical iPhone keyboard, safe-area and persistence checks with synthetic data.

### 2026-12-02 — Codex / staging deployment
- Status: BLOCKED on identifying the exact source revision of the active staging Worker.
- Cloudflare confirmed `adp-one-staging` in the matching workers.dev account, with the documented isolated staging database and authentication provider. The endpoint challenged unauthenticated requests.
- Active Worker version `04e5d17a-c389-4a63-957c-d008d7915a06` reports a secret update and carries no Git SHA. The protected revision marker requires a staging login.
- The fix is verified on the `develop` base in [draft PR #47](https://github.com/akilaperera7/ADP-ONE/pull/47). Obtain the active marker SHA, apply the fix to that source, and verify the resulting staging artifact before publishing.
- Deployment: NOT DEPLOYED. No changes to Worker settings, main or data.
