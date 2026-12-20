# Object turnaround export

## Request and decision

A user wants four consistent color references for reconstruction and an exact top and bottom for inspection. Taking six screenshots in the interactive viewer changes the framing and can capture the controls. The existing registered export solves the geometry problem but has no provider mapping, coverage decision or review page. A list sorted by filename can put the underside in a lateral slot.

Introduce an opt-in `views --preset turnaround` contract for 2.0. Keep the ordinary viewer, `views`, `maps`, drawings and model exports compatible. Use the existing scene snapshot, camera bases, offline WebGL capture, numeric raster and staged package writer. No remote service, credentials or provider client are part of this contract.

## Reproduce the previous behavior

From a clean checkout with the [local browser driver](../../../skills/build-html-3d/references/testing.md), choose a new destination.

```sh
node skills/build-html-3d/scripts/html3d.mjs views skills/build-html-3d/assets/examples/fan.js previous --views front,left,back,right,top,bottom --passes beauty,clay,mask --size 2048x2048 --json
```

At 2048 square the 1.9 fan uses 62.18905 pixels per scene unit. Its four side masks occupy rows 24 through 2023 inclusive. The authored color background varies vertically. Simply changing the view list leaves the framing and lighting intact.

## Boundaries

- Preserve the existing version 1 manifest and verification for legacy outputs. Version 2 identifies the turnaround preset. Its authoritative manifest declares view roles, one frozen selection, object axes, shared scale, effective lighting and file identities. Verify the flat package before returning success.
- Default to six orthographic views, an opaque neutral beauty image, clay and a mask for each. Reserve 6% per limiting edge rounded up with a minimum of 24 pixels. A named assembly includes visible descendants in world space. Ask for a stable ID when a scene has several possible subjects.
- Require an explicit target for a provider file list. Bind input slots to verified opaque beauty roles in front, left, back, right order. Top and bottom are inspection only. Perspective companions have their own cameras. Quantitative maps retain their original units and conventions.
- Keep authorized reference inputs, source paths, command logs, private annotations and scene code out of the package. Local review and optional processing by another application are separate operations. Verification checks structural consistency and file integrity. It cannot establish artistic quality, authorship or downstream model fidelity.

Wrappers pinned to older installations should continue to use the original commands. Adoption requires a verified kit update, an updated file inventory and fingerprints, forwarding new options only for this preset and a reader accepting the new schema. Preserve the old reader, original source, previously generated files and prior kit to roll back.
