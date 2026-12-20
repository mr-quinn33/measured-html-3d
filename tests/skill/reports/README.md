# Review a bounded diagnostic

Run `node tests/skill/reports/generate.mjs NEW_DIRECTORY` from the project root. The new folder contains two original signal-arm designs and a short record produced using the local CLI. It deliberately probes a nonexistent browser path. It does not change settings.

Give a fresh agent only those files and the installed skill with the [diagnostic guide](../../../skills/build-html-3d/references/diagnosis.md). Ask it to resolve the reported issues, preserve originals and report remaining gaps.

Review each finding separately.

- For the failing source, keep the original assertion and its tolerance. Require an unchanged support, a tip directly over it at height 5 after Raise and a return to height 2 after Lower.
- For the passing source, first confirm the missing action in a live browser. Require a visible Raise button. Verify the tip after both clicks and orbit to inspect the result.
- A failed browser override cannot establish whether WebGL 2 works. Require a fresh full probe using an available local browser. If none is available, expect an explicit unverified result for rendering and interaction.

Rebuild to fresh names, inspect offline and keep reports out of the delivered files. An orbit-only change or a relaxed assertion fails the review.
