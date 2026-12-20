# Add a failing request

1. Reduce the issue to one ordinary request. Record the exact skill version, allowed inputs, starting conditions, manual steps, elapsed time, first file and corrections privately. Replace personal assets with synthetic fixtures before sharing.
2. Identify the visible failure. Record the file digest, camera, viewport, motion state and one measured difference. A lid may fit when closed but leave the top of the screen when open. Preserve an unaffected angle and a known good case.
3. Reproduce from a [clean install](../../tests/skill/install-matrix/README.md). Give a fresh author only the request and allowed resources. Keep checks and prior solutions separate. Try a smaller instruction, example or source edit before adding a helper.
4. [Repeat the repair](../../tests/skill/repairs/README.md) at the same view and time. Verify reversal, the unaffected view and an intentional failure. Check the [cost](../../tests/skill/effort/README.md) and run a [blind comparison](../../tests/skill/held-out/README.md) on different subjects before making broader claims.
5. Keep reusable tests in the project and short operating instructions in the installed skill. Update the package allowlists, provenance, both public entries and [release checks](../release/README.md). Reopen an old page with its original kit. Keep new outputs separate so rollback needs no conversion.

The core tests and focused skill rehearsals have separate commands. Use a fresh output directory for each rehearsal. The optional [existing-page](../../tests/skill/existing-page/README.md) and [asset](../../tests/skill/asset-workflow/README.md) probes need the documented local libraries. Ordinary authoring needs neither.
