# One page from a short request

Work in the project. Set `SKILL_DIR` to the absolute path of the installed folder containing `SKILL.md`. Quote paths with spaces. A new scene needs Node.js 20+ for authoring and a WebGL 2 browser for viewing.

1. [Translate the brief into checks](brief.md). Name the subject, the action and one fixed landmark. Keep supplied measurements distinct from estimates. For an existing file [recover the design](reopen.md) before editing. Check [permissions](input-routing.md) for supplied material.
2. In an empty project, follow [first run](first-run.md) for the PowerShell commands. Start a local JS design or borrow [one technique](recipes/index.md). The [scene API](authoring.md) receives the argument `s`. Replace example geometry, labels and actions with an original design.
3. Frame the entire motion. Check the rear and a narrow screen with the actual controls visible. Give the main action space and let secondary controls recede. Use stable IDs and test an attachment against a fixed support.
4. Review the source before executing it. Build to a fresh name. The builder checks geometry and runs the design tests. Use `check` separately to investigate an assertion or iterate without producing a page. The equivalent POSIX shell commands for a finished design are below.

```sh
node "$SKILL_DIR/scripts/html3d.mjs" build design.js scene.html
node "$SKILL_DIR/scripts/html3d.mjs" audit scene.html
```

5. Copy only the HTML into a fresh directory, rename it and open offline. Check errors and external requests. Inspect first load, halfway, both limits and reversal. Recheck from a revealing angle and at phone width. Try the real buttons and keyboard. [Diagnose](diagnosis.md) discrepancies and [repeat the failed observation](repair.md) after each source correction.
6. [Link the tested file](delivery.md). Mention controls, relevant assumptions and any checks you could not run. Without a browser report geometry and packaging results only.

For another edit, [compare protected measurements](changes.md), [save a new version](revision.md) and leave [enough context in the design](continuity.md) to continue from the page alone.
