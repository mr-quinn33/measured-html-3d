# Camera and construction

## Decide what an image proves

Record the chosen reference, its pixel dimensions, crop, and any measurements the user knows. Keep alternatives separate. Use silhouettes, vanishing directions, repeated modules and contacts as evidence. A single painting rarely determines absolute scale, the backs of objects or one unique camera.

Set a scale anchor, such as one known width, and a world origin. If nothing has a known size, call that width one unit. Work in these units through geometry, animation, picking and export. On a site, sketch a plan and a section. On a product, start from the centerline, bearing faces, wall thickness and pivot locations. On a chart, fix the data domains and how each axis maps into space.

Record a compact list of landmarks with IDs, world positions, image pixels, confidence and whether they are held out for review. Include near and far points, both sides and more than one height. Mark inferred depths. Do not fit every unknown at once.

## Lens conventions

The common math is in [math.js](../assets/viewer/math.js). At zero yaw and pitch the eye sits on the negative Y axis, looking toward positive Y. Positive yaw moves the eye toward positive X. Positive pitch looks down. The view remains well defined at 90 degrees.

- `target` is a 3D point on the optical axis. `distance` is eye-to-target distance. `fov` is horizontal field of view in degrees at the design `aspect`. Set `roll` only when justified.
- `span` instead gives the full width for an orthographic camera. Use `span:'auto'` to fit the bounds. Omit `distance` for automatic perspective framing. `padding` adds breathing room to automatic fits. Use explicit framing for matched views and intentional crops.
- By default the entire original frame fits inside different viewport shapes. A wider screen reveals extra sides. A narrow screen reveals more height. For a non-calibrated hero composition, `compact:.7` permits the visible width to shrink to 70% on narrow screens. Recheck both orientations. The reference divider restores the full design width.
- `near` and `far` measure forward distance. Keep the near plane as far forward as the closest detail permits. An unnecessarily large range can make overlapping depths flicker.

For a perspective point `P` let `v = P - eye` and `d = dot(v,forward)`. Let `sx,sy` be the half-angle tangents after aspect framing. Top-left pixel coordinates are

```text
x = width  * (1 + dot(v,right)/(d*sx)) / 2
y = height * (1 - dot(v,up)   /(d*sy)) / 2
```

In orthographic projection, use the half spans for `sx,sy` and omit the factor `d`. `cam.project(P)` returns `[x,y,d]`. The third number is forward depth. Pass the known world elevation separately. Use `cam.plane(x,y,knownZ)` for a horizontal plane or `s.firstHit(cam.ray(x,y))` for actual triangles. The plane call returns null for parallel or backward rays. Reject off-frame or clipped points separately. Work in CSS pixels for events and overlays. Use drawing-buffer dimensions for pixel readback.

## Fit a measured camera

Copy [landmarks.json](../assets/examples/landmarks.json) and replace its measurements. Run

```sh
node "$SKILL_DIR/scripts/html3d.mjs" fit landmarks.json
```

The example uses rounded pixel measurements of the stationary [starter](../assets/examples/starter.js) at time zero. It starts about 27 pixels off, fits seven points and keeps two aside. The maximum residual should be below one pixel. Choose a task-specific `tolerance` for a painting.

1. Supply `size:[width,height]` and a plausible initial `camera` with `target,yaw,pitch,distance` and a known `fov` or numeric `span`. Use the actual reference crop. Work with square pixels.
2. Each point has `world:[x,y,z]` and `pixel:[u,v]`. Optional `weight` is positive. A point with `holdout:true` tests the result without steering it.
3. Start with `solve:["yaw","pitch","distance"]`. Other choices are `targetX,targetY,targetZ,roll,fov`. In orthographic mode fit `span` with angles and a constrained translation. Orthographic distance cannot be inferred from image positions.
4. The local least-squares fit returns camera settings and individual residuals. Use the camera object in `s.view`. An explicit `tolerance` makes the command exit unsuccessfully if any point, including a holdout, misses it. Check multiple starting guesses. If they produce different depths with similar errors, lock scale or lens and measure again.
5. A whole-image offset suggests target or crop. Opposite errors near and far suggest pitch or focal length. A few local outliers suggest mismodeled parts or stylized perspective. When geometry conflicts with the drawing, preserve credible structure and identify the discrepancy.

## Prove the build

Use measurements with a failure condition. A visible gap beneath a foot deserves a vertical ray. A buttress that seems sloped needs sections at several heights. A moving linkage needs its whole travel checked.

```js
// Sample two sides of a named solid whose intended axis is world Z.
s.test('Upright shaft', () => {
  for (const z of [.35, .8, 1.3]) {
    for (const sign of [-1,1]) {
      const ray={o:[sign*2,0,z],d:[-sign,0,0]};
      const hit=s.firstHit(ray, part=>part.id==='shaft');
      s.expect(hit && Math.abs(hit.point[0]-sign*.2)<.001,'Side drift at '+z);
    }
  }
});
```

Choose probes clear of applied trim. A matching bounding box cannot prove a recessed face is upright. For one point use `s.visibleFrom(cam, point, [idsToIgnore])`. To protect a whole switch, button or platform, check a convex planar region. Supply its world vertices in boundary order.

```js
s.test('Keep the panel visible from the plan camera', () => {
  const cam = s.camera('plan');
  const corners = [[-1,-1,.01],[1,-1,.01],[1,1,.01],[-1,1,.01]];
  const result = s.region(cam, corners, {gap:.002});
  s.expect(result.inFrame, 'Part of the panel is offscreen');
  s.expect(!result.blockers.length, 'Covers the panel: '+result.blockers.join(', '));
});
```

The test clips potential blockers against the rays through the boundary, the camera's depth range and the front of the receiver. A sliver between sample points still registers. `gap` is the permitted relief in world units along the face normal. To exclude an attachment, pass `ignore:['id']` only when it is intentional. The test treats visible triangles as opaque and two-sided. Divide concave areas into convex patches. Check HTML controls separately. Repeat across the critical poses of moving parts. These checks address visibility and do not solve collision dynamics.

Review the primary camera, an oblique that exposes depth, an elevation that removes convergence, and a close view of the disputed joint. For an authorized local overlay, build with `--reference image.png`. Set the first camera's aspect to the image width divided by height. Use Compare or C. The option embeds the image bytes, including metadata. Omit it for deliveries that must exclude the reference.
