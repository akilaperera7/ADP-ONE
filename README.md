# S03 Academics visual acceptance

**Verdict — fail on the tested release SHA.** The full 320, 390 and 402 CSS px by dark/light matrix ran at 844 CSS px height using Chromium 156.0.8078.79 on the existing revision-stamped local build of `845d5891c6c746e0bf869d72c471af8cefde69bb` and isolated synthetic Miniflare accounts. No release source or CI changed.

[Dark contact sheet](dark-contact-sheet.png) · [Light contact sheet](light-contact-sheet.png)

| Width | Theme | Course edits and navigation | Project interactions | Study dialog placement (left, top in CSS px) | Light heading contrast |
| --- | --- | --- | --- | --- | --- |
| 320 | dark | Pass | Pass | Fail (-160, −422) | No heading contrast defect observed |
| 320 | light | Pass | Pass | Fail (-160, −422) | Fail |
| 390 | dark | Pass | Pass | Fail (-195, −422) | No heading contrast defect observed |
| 390 | light | Pass | Pass | Fail (-195, −422) | Fail |
| 402 | dark | Pass | Pass | Fail (-201, −422) | No heading contrast defect observed |
| 402 | light | Pass | Pass | Fail (-201, −422) | Fail |

## Blocking observations

- The course manual-study dialog is half off the left edge and starts 422 CSS px above the viewport in every combination. The Subject field is wholly above the viewport after the dialog settles. Visual entry and save acceptance failed. The screenshots named `manual-study-settled.png` were taken after 600 ms.
- Light theme renders course and project headings in RGB(248, 251, 255), including Topics, Projects, Milestones, and Kanban Board. The computed contrast against the white Topics card is approximately 1.04:1. The light Log study session action also uses dark text on a dark teal background (approximately 1.54:1 using computed solid colors).

## Passed interactions

Across all six runs, course overview, long topic labels, progress edits, titled and legacy note edits, dirty navigation guards, links, disabled private uploads and independent account state were exercised. Project list/detail, milestones, three Kanban lanes, card movement, creation, card removal, archive, dirty-back confirmation and return to Academics passed. Project Save was reachable, unobstructed at the sampled hit point and 44 CSS px high. The 78 measured states had no document horizontal overflow. The editor offers Archive and card removal in the tested UI. Native iPhone remains pending.

## Evidence by viewport and theme

Each directory has original viewport and full-page PNGs, a settled manual-study image, an interaction log and a diagnostics log with computed colors and geometry.

- [320 dark](320-dark/) · [interaction log](320-dark/run.log) · [measurements](320-dark/diagnostics.log)
- [320 light](320-light/) · [interaction log](320-light/run.log) · [measurements](320-light/diagnostics.log)
- [390 dark](390-dark/) · [interaction log](390-dark/run.log) · [measurements](390-dark/diagnostics.log)
- [390 light](390-light/) · [interaction log](390-light/run.log) · [measurements](390-light/diagnostics.log)
- [402 dark](402-dark/) · [interaction log](402-dark/run.log) · [measurements](402-dark/diagnostics.log)
- [402 light](402-light/) · [interaction log](402-light/run.log) · [measurements](402-light/diagnostics.log)
