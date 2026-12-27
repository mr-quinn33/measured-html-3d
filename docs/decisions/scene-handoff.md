# 1. One evaluated scene for rendering and GLB

Accepted 2026-12-27 by the repository owner for release 2.1.0 as an additive optional module. Existing viewer, CLI, asset and registered export contracts remain unchanged.

## Problem

A renderer that rebuilds a design independently can lose an optional layer, double a parent transform, or add a fitting after GLB creation. The original builder audit then describes an earlier page. A geometry-only GLB check cannot establish which revision was rendered.

## Approach

Use the [optional Node interface](../../skills/build-html-3d/references/handoff.md). Freeze the checked pose as asset v1, select authored hidden roots explicitly and derive one asset with local additions. Keep portable material v1, the existing GLB writer and its single world conversion. Validate the actual bytes with a reader that shares no writer or math functions. The consumer declares its own lighting, renderer identity and final HTML digest.

Running the source separately for each output permits state drift. Flattening world geometry discards instancing and pivot hierarchy. Embedding a second geometry format in the viewer increases the default surface and risks changing historical pages. Keeping this module optional adds a file inventory change and a readback cost only for adopters.

## Compatibility and evidence

The compact viewer, baseline snapshots, registered manifests and clip sampler retain their contracts. A frozen GLB does not convey runtime behavior. Hashes require an independently trusted record. The [example](../../tests/interchange/handoff/run.mjs) compares two views of two poses against analytic landmarks and decoded channel samples. [Negative tests](../../tests/handoff) exercise selection, geometry, units, images, source, render and page changes.

Install the complete candidate alongside the pinned version in a separate directory. Review its archive inventory, run the example and compare application-specific results before opting in. Roll back by removing the import and switching to the preserved installation and original inputs. Retain each earlier receipt with its corresponding files.
