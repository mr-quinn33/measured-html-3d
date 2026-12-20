# Signal arm preservation

From the project root run `node tests/skill/preservation/check.mjs NEW_DIRECTORY`. Use a fresh directory. The test runs without writing if the directory argument is omitted. It compares two trusted designs and rejects an oversized arm, an offset pivot and a changed camera. See the [change checklist](../../../skills/build-html-3d/references/changes.md).

Keep original.html and longer.html separate. In each page select Bench, click Lamp and Raise, then inspect Front. The tip center rises to 9 or 11 cm respectively. The pilot stays lit. Return to Bench, Lower and switch Lamp off. Verify the exact starting pose and compare the fixed pin, foot, controls and framing. Keep local screenshots outside the page. The Node test checks geometry and action callbacks. Live controls and appearance require this separate browser pass.
