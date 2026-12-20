# Diagnose a scene from bounded evidence

Start with a short record. Keep paths, private images, input data, credentials and raw logs out of the record and the page. Use local aliases for parts and files. Include a digest only when safe to share.

> **Failed** · latch, side view at 50% travel, 390 × 800. The tip should rise above the seat. Its height stays at 2 cm while it moves sideways. The pivot may use the wrong axis. Measure the local tip and fixed pivot at both endpoints. Correct the transform and replay the same control, then inspect a second view.

Write the observed symptom and location first. Separate measurements from a suspected cause. Give one next action and the exact recheck. Use **unverified** when a prerequisite blocked observation. Use **failed** when a check actually contradicted the expected result. Record successful checks with their scope.

| Evidence | What it tells you | Next action and confirmation |
| --- | --- | --- |
| `doctor --full --json` | Find the failing `checks[]` entry by `code`, `ok` and `remedy`. Missing driver, browser or WebGL 2 leaves live behavior unverified. | Try the indicated local capability with an authorized working configuration. Rerun the full probe, then open the same page. Without it, run available geometry and packaging checks and report the gap. |
| `check` | A named failure may appear only on stderr with nonzero exit. A successful `passed` list covers the authored assertions. | Locate the named test and its part. Compare local versus world coordinates, axis, units and parent transform. Keep the expected value fixed. Rerun the same test after editing source. |
| `audit` | `sha256` identifies the page. `templateMatch` and `reference` describe packaging. | Match the file to the reviewed build and inspect any unexpected embedded input. Review executable code before opening. |
| Preview `report.json` | Match `sha256`, then inspect `ok`, `errors`, `network`, `passes` and the relevant `screens` entry and image. A missing report can mean capture never started. | Repeat the named view and time at identical dimensions. Inspect the first bad frame and an unaffected view. A changed frame or successful parse cannot establish correct interaction. |
| Visible control | Record the clicked target and one subject landmark before and after. A camera move can leave the requested part unchanged. | If the control is absent, inspect registration and visibility. If it fires, follow its handler to the affected part. Retest through the interface, reverse and verify the original position. |

Preserve the first file and failed check locally. Rebuild to a fresh name and follow [testing](testing.md) and [delivery](delivery.md).
