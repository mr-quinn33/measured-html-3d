# Repair the source and replay the failure

1. Keep the original page, its editable source and the last passing build. Review executable code before running it. [Record the failure](diagnosis.md) and reproduce it with the exact camera, viewport, time and control sequence. If it only fails after a resize, preserve the order of operations.
2. Identify which value owns the symptom. For a cursor lifting above a rail at half travel, check both parts in world units. If its sideways movement is correct, remove the unintended vertical offset in the pose function. Keep the rail, travel distance, starting height, lens and tolerance fixed. A change to a child inside a moving group may need a local correction.
3. Change the smallest relevant source expression. Run the existing checks and a known bad case that must still fail. Build to a fresh filename and audit. Compare the diff for deleted tests, weakened thresholds, hidden parts or a tighter crop. Preserve the failed build as evidence.
4. [Repeat the original probe](inspection.md) on the renamed file alone offline. Confirm the cursor still travels and returns, with its lower edge seated at the same failing time. Operate the real control and reverse it. Inspect an untouched view and a known-good comparison for regressions. Keep evidence separate from the [delivered file](delivery.md).

If the same failure persists, revisit the cause before trying again. Stop at the repair limit or when another attempt would repeat the same guess. Keep the last working page available. Report the remaining discrepancy with its measured size, the exact failing action and what evidence or decision would resolve it.

If a browser is unavailable, complete the source and packaging checks you can run. For example, “The rebuilt file passed the geometry and packaging checks. Chrome was unavailable, so I could not verify the moving cursor or phone controls.”
