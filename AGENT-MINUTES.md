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
