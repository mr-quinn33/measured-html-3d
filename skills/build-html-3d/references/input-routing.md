# Decide what can travel

Classify each input before opening or executing it. Keep a local note with its role, intended use, permission source, permitted transformations, redistribution scope, required credit and inferred constraints. A request to compare an image may authorize local inspection while leaving redistribution out of scope.

| Input | Route | Check before delivery |
| --- | --- | --- |
| None | Start an original design with the bundled viewer. | Use illustrative dimensions where needed. |
| Reference | Use permitted measurements and [camera fitting](reconstruction.md) locally. Distinguish visible proportions from inferred depth. | A comparison-only image stays outside the page, including thumbnails and overlays. |
| Reusable asset | Check rights for the model and each dependency, including textures. Record scale and axis assumptions. | Include only approved content with the exact required notices in the permitted location. |
| Local dataset | Confirm units, permitted fields and whether original rows or only summaries can travel. | Project to allowed fields before building. Hidden columns, identifiers and source paths can be recovered from scripts. |
| Existing page | [Review the shell and source](reopen.md) before running code. Keep the host renderer, controls and notices. | Check permissions for a separate offline copy, including redistributed libraries. |

**When scope is unclear**, continue with independent original geometry or an explicitly illustrative placeholder if that serves the request. For an essential image ask “May I embed a copy in the shared HTML, and what credit should accompany it?” Keep uncertain material out until resolved. Avoid external uploads.

**Check the actual file.** The kit copies the entire image supplied with `build --reference`, including metadata. For a private comparison build a separate delivery page without that flag. For permitted inclusion inspect metadata, previews and visible content first. Use an approved clean copy where allowed. Keep required credits intact. If a required notice cannot travel with the requested format, resolve that conflict before including the asset.

Run `audit` and check the `reference` flag. It covers the kit comparison slot only. Inspect recovered design text, inline data, scripts, paths, comments and decoded assets for unexpected content. Open the renamed page alone offline, check any visible credit and compare controls, then follow [delivery](delivery.md).
