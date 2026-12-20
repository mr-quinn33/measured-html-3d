# Inspect the state most likely to fail

Use the [offline preview](testing.md) for a first look at trusted kit HTML. Open the moved page by itself. Inspect the first frame before interacting. Then change one condition at a time. Keep a known-good comparison with the same lens, viewport, time and action state.

| Risk | Smallest useful probe |
| --- | --- |
| An object reads well only from the front | Orbit past the silhouette to a rear oblique. Look for a missing wall, hollow edge or exposed internal part. Use clay if dark finish masks the seam. For a critical sightline check the first surface hit by a ray. |
| An action appears usable but fails on a phone | Narrow the viewport with the full UI visible. Check the label and what actually receives a click at its center. Use the visible control and verify the changed part, then reverse. A direct callback bypasses overlays. |
| A seated part drifts during motion | Compare rest, the largest expected displacement and return. Measure the moving point against an independent support in world units. A level track can use cursor minimum Z minus track maximum Z when their footprints overlap. Check intermediate samples too. |

For repeatable motion, wait for `window.html3d.ready`, pause with `setPlaying(false)`, call `choose(viewId)` and `setTime(seconds)` on the viewer, then `render()`. For stateful motion, reset and replay the same input sequence instead of seeking. Record the actual [camera and action](authoring.md). If perspective hides a gap, compare a fixed orthographic view. Use [registered views or depth and ID maps](exports.md) only when a measurement needs them.

Keep the smallest reproducer beside the local evidence. Include the file digest, part ID, camera ID and any orbit offsets, CSS viewport, time or action sequence, expected value and observation. After a source edit, repeat the failing sample and an unaffected one. Keep captures and logs outside the deliverable. When no browser is available, distinguish scene checks and packaging from unverified visual or interaction claims.
