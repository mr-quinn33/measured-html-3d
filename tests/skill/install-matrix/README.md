# Test a fresh installation

Use a trusted extracted skill ZIP, including its manifest. Verify the ZIP digest first. Run the check from any working directory with absolute paths. Choose new output directories outside the installation.

```sh
node "$PROJECT/tests/skill/install-matrix/check.mjs" "$SKILL_DIR" "$NODE_RUN" node
node "$PROJECT/tests/skill/install-matrix/check.mjs" "$SKILL_DIR" "$BROWSER_RUN" browser "$OLD_STARTER"
```

The last argument is optional. It must point to an archived starter page with the same design. Compare the recovered text only. A different shell still needs review.

The probe copies the skill into a path with spaces and Chinese characters and verifies its files. It forces an absent optional driver for CLI calls. The default `doctor` command, source checks, build, audit and recovery should still work. Full diagnosis should identify the driver problem. A second build to an occupied destination must fail without changing the page.

The browser run additionally needs the [optional local driver](../../../skills/build-html-3d/references/testing.md). It independently opens the renamed file alone in offline Chromium, clicks the bilingual controls, checks the flag at heights 1, 3 and 1, and captures the raised state. Inspect the image for obstruction. Record exact host and browser versions, agent and skill versions, hashes, missing tools, manual setup and unsupported cases. The command-line probe cannot establish natural skill discovery. Test that in a fresh session.
