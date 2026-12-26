# ADP One desktop workspace · 26 December 2026

The private branch `quality/desktop-life-os-20261226` starts with [the December 22 iPhone build](https://github.com/akilaperera7/ADP-ONE/commit/f50c8851f2663e2e610b684888bbd490e115695f). The [desktop implementation](https://github.com/akilaperera7/ADP-ONE/commit/db3dd078a2cca55adcfaea96e15daec6dd671129) has Git tree `183c773848abc4fe2d5204bb375e79b2905a63f3`. The app and its existing routes, forms, account system and APIs remain in place. No release or merge took place.

## Using the workspace

- At 1024 CSS pixels and above, collapse the left sidebar for more space. Use the pin button to choose up to five shortcuts. Pin selections and the sidebar state belong to the current account in this browser.
- Press Ctrl K or Command K to search pages, academic tasks and calendar entries. Use the arrow keys and Enter to open a result. Search runs locally on loaded records. Quick add opens the existing task, event, food, weight or transaction form.
- On Home, pick a date in the upcoming week. The top four open tasks are ordered by due date, then priority. Check one off and use Undo to restore it. The budget value includes cents. The artwork is an original 95,766-byte WebP loaded by the desktop header.
- Academics pairs the next copied task and actual timer history with the timetable. The task source remains manual. Calendar keeps the week editable, with short time labels and a jump to an exam week. Habits places monthly history next to the daily checklist.
- Training and Nutrition put logging beside the latest measurements and diary. Financials separates available funds, the budget after bills and recent spending. Settings groups account controls, study and training, and personal preferences.
- Projects displays the three existing Kanban lanes together. Changing pages with a modified draft prompts before discarding it. Saves use the existing revision check. The project list provides loading, empty and retry states.

## Rendered review

The first walkthrough found a large gap when the task list was short, a diary pushed below the viewport, and Calendar titles broken into partial words by the resize handle. Home now uses independent columns, Nutrition pairs its summary and diary, and weekly events keep a 44px handle with the icon at the edge. A mobile comparison also caught the new column wrappers changing the spacing by Hydration. The final phone selectors preserve the dashboard and hide it when the library or diary is open.

The private review file contains 58 Chromium captures in 28 views. The 22 before/after pairs use the same synthetic data and a 1366 × 900 viewport. Example views use a more populated synthetic account and are for exploring the layout. No real account data is in the gallery. The viewer passed image decoding, zoom, keyboard switching and a 390px page-width check.

## Verification

Node 24.24.0 and pnpm 11.25.0. All writes below used synthetic fixtures or a disposable local Worker. Build once before running browser scripts. For WebKit, set `ADP_ENGINE=webkit` and leave the Chromium executable override unset. Set `ADP_EVIDENCE` to a separate local directory for each run.

| Check | Result |
| --- | --- |
| `pnpm exec tsc --noEmit --incremental false` and `pnpm run build` | Passed. The build flagged minified chunks over 500 kB. |
| `node --test tests/*.test.mjs` | 201 passed, zero failures or skips. |
| `node scripts/qa/test-worker.mjs` | Seven groups passed, including ownership, revisions, restore, retry and logout. |
| `node scripts/qa/fitness-first-fold.mjs --desktop` | Chromium and WebKit passed. Eight routes at 1024 × 768, 1280 × 800 with 125% root text, 1440 × 960 and 1920 × 1080. Also exercised date changes, keyboard search, task completion and undo, opening all five entry forms, task and event saves, full reload, pins, two users, project draft protection and light appearance. |
| `node scripts/qa/fitness-first-fold.mjs --polish` | Both engines passed 22 routes at 390 × 844, 320 × 700 with 150% root text, and 1366 × 900. No document overflow, offscreen panels or undersized audited controls. Verified copied-plan access, recurring and overnight agenda items and focus return. |
| `node scripts/qa/accessibility-journey.mjs --strict-targets` | 72 mobile states per engine. No detected overflow, small targets or missing label candidates. Included project, milestone and card save/reload, account isolation and Settings retry. |
| `node scripts/qa/fitness-first-fold.mjs --nutrition-only` | Both engines passed 320, 390 and 402px checks, including library tabs, return to Nutrition, portion calculation, saving a meal and the diary. |
| `node scripts/qa/browser-journeys.mjs --finance-only` | Chromium passed account onboarding, transfers, posting bills, edit/delete, reload, stale writes, uncertain responses and account separation. |

The initial parallel WebKit mobile run timed out during a dock click. The separate retry and final checks passed. The desktop and accessibility journeys ran before the final phone-only Nutrition selector adjustment. The route and Nutrition suites ran on the final clean build, along with Finance, Worker and unit tests. All 24 final 390px Chromium captures matched the December baseline byte for byte. Browser automation does not establish physical-device, screen-reader or production performance acceptance.

## Release hold and rollback

1. Recheck the existing host and recover its exact serving tree and bindings. The last recorded marker `a7c6207f52082f65f90935f724e228a12f2bad28` was unavailable in GitHub during recovery. See [December recovery notes](iphone-quality-20261216.md). Reconcile all intervening changes before promotion.
2. Review the diff against the recovered tree, preserve the current deployment version and verify backups. After approval, use the existing private staging target and synthetic accounts to test authentication, account switching, save/retry, reload, offline states and calendar dates. Check a physical PC, keyboard navigation, assistive technology and iPhone Safari.
3. Obtain explicit deployment approval before any rollout. Verify the served revision and asset hashes. On a regression, restore the previous verified application version with its existing bindings. This change requires no data migration or database rollback.
