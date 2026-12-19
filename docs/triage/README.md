# Maintainer intake

1. Screen for sensitive content before asking for evidence. Stop public discussion, restrict exposed material where possible and follow [security](../../SECURITY.md). Never copy private details into labels or duplicates. Direct usage and conduct questions to [support](../../SUPPORT.md).
2. Pick the closest template. Suggested labels are bug, render, docs, performance, import and feature. Use plain text if unavailable. Check version and minimal synthetic steps. Review source before reproduction. Request missing details with needs-info. Link duplicates to one sanitized canonical report, preserving new environments and confirming the same cause before closing.
3. Rank impact. S1 blocks distribution for data loss or an unusable core path. S2 is a reproducible regression with a workaround or major visual defect. S3 is localized polish or documentation. Escalate S1 to the owner for a hold. Keep proposals unranked until scoped. Record reproduction, affected surface and next reviewer.
4. Assign a patch milestone only after maintainer acceptance and capacity review. Send breaking proposals through [governance](../../GOVERNANCE.md). Link regression checks and verify a fix against the original environment before closing as fixed. At milestone review revisit stale reports, request missing facts once, then close unreproducible cases with reopening instructions at a subsequent review. Keep confirmed regressions visible.

## Routing exercises

| Synthetic intake | Decision |
| --- | --- |
| Fan 1.0.x, Chromium WebGL 2, reduced motion off. Rotate from perspective to ortho and a second silhouette stays behind. Expect one contact shadow. | render, S2. Compare paused and moving frames at matching scale, record GPU and run the browser ghost test. Escalate if the artifact obscures the scene. |
| Same fan report with a different DPR | Link as possible duplicate and retain the scale. Retest before merging reports. |
| GLB initial pose loads correctly but importer shows no motion | import to support. Explain static export, offer feature proposal if needed. |
| Missing Chinese build command | docs, S3. Check the corresponding English step and test both. |
| Synthetic 247-column scene takes twice the prior frame time | performance, S2 once reproduced on the same backend with warmup. |
| A private customer file might expose secrets | Stop intake, refer privately and request no public attachment. |

## Discoverability proposal

For owner review only. Suggested description “Build measured 3D scenes as standalone offline HTML with a Node CLI.” Suggested topics webgl2, procedural-modeling, offline and gltf. Use a reviewed synthetic fan crop for a social preview after rights and small-size checks. Keep Discussions closed until a moderator accepts coverage, escalation and archive duties.
