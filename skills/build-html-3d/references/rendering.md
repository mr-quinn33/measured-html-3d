# Rendering and motion

## Decide where complexity belongs

Use the kit for solid parts, static or rigid animated assemblies, small spatial simulations and procedural surfaces. Keep the project renderer for an existing application. For large external models, skeletal animation, a massive point cloud or a custom ray-marched volume, reuse the measurement and review process and choose an appropriate data path. The supplied viewer has no general asset importer, physics engine, transparency pipeline or skinning system.

A clean HTML handoff can use several source files. Assemble scripts, shaders and permitted data into one file at build time. Keep the browser free of unresolved module imports, external stylesheets, font downloads, URLs, local file reads and cross-origin fetches. For binary assets, encode the bytes once in a data block, check lengths and decode to typed arrays. For an authorized external mesh, preserve index order, normals, axes and units. Check one assembled group in the browser before bulk conversion.

## Structure the frame

- **Static subjects.** Keep the primary camera, click rays and overlay projection in one convention. Render on invalidation. The kit refreshes on camera changes, scene edits or resize and can leave a static canvas idle.
- **Repeated objects.** Reuse local topology with instance transforms. The kit batches matching shapes and uploads per-instance transforms and finish attributes. Give groups their pivots and move them instead of recreating meshes. Use a few segment counts appropriate to the projected silhouette.
- **Animated objects.** Prefer absolute time functions for seekable motion. For simulations, accumulate elapsed time, step a bounded number of fixed updates, then interpolate for display. Expose restart or pause when the user needs it. Keep rule updates independent of draw calls. Recheck the full swept volume.
- **Complex environments.** Start with a lit mesh and depth pass. When a fixed camera sees static scenery plus water or particles, cache the stable color and depth. Update the independent effects using depth tests and world-space coordinates. Invalidate both on changes to view, viewport, geometry, pose, light or relevant material parameters. For moving geometry, update its depth and the shadows it casts.
- **Very dense scenes.** Profile the bottleneck before optimizing. Draw expensive hidden layers after their occluders. For camera culling, test actual bounds against all frustum planes. Reflect the bounds for a mirror camera, preserve ties at coplanar surfaces and compare color and depth against a full draw across representative views. Retest picking. A single fast screenshot proves little about moving-camera cost.

The bundled renderer uses directional lighting, a shadow map, a procedural environment highlight, a small depth-based contact pass and optional multisampling. It does not solve global illumination. For a large architectural study, a separate offline baker may sample hemisphere visibility, key visibility and bounced color into vertex attributes. Keep acceleration libraries optional and outside the HTML. Start at modest resolution and increase samples only where comparison reveals a benefit.

## Attach effects to the underlying form

Sample model-space grain on moving parts so it travels with them. Use world coordinates for a shared water height, dust layer or atmospheric gradient. Use object tags or a baked attribute to identify materials. Derive wear from contact geometry, cavities, material response and direction of travel. A saturated shoreline should follow the actual solid-water intersections. A planar reflection uses the mirrored eye and geometry, a clip plane, reversed winding and local perturbations. Distinguish a stylized highlight from physically reflected geometry.

To change an existing kit material without forking the renderer, set `surface` to a GLSL function body and assign a numeric `tag` to the part. Variables in scope include `local, world, seconds, region, color, N, roughness, emission` and `noise(vec3)`. The last four material variables may be changed in place. Color enters as sRGB-like values. The renderer converts to linear for lighting. This hook affects shading, not vertices or picking. Use `live:true` if only the shader changes with time.

```js
s.set({live:true, surface:`
  if (region == 7.) {
    float v = noise(local * 6. + vec3(0.,0.,seconds*.15));
    color *= .82 + .28*v;
    roughness = mix(.18,.42,v);
  }
`});
s.sphere('sample',[0,0,0],1,'#947452',{tag:7});
```

Keep time uniform updates cheap. For a custom simulation of ripples, use ping-pong state buffers with fixed time steps, inject impulses only at actual impact coordinates and clamp the boundary. Verify device capabilities and provide a lower-cost material when an optional float target is unavailable. Do not simulate the whole scene by warping a single image.

## Debug in this order

| Symptom | Check |
| --- | --- |
| The object looks right only in one view | Freeze the lens, remove material detail and inspect a section and hidden side. |
| A face disappears when orbiting | Check indices, winding and unintended negative scale before disabling culling. |
| A label drifts on high-DPI screens | Keep pointer coordinates in CSS pixels and use the same camera for the label. |
| A surface flickers | Look for coplanar duplicates and excessive near/far range. Model a recess or real thickness. |
| Faint copies of edges remain when paused | Inspect the contact shading alone. Widely spaced depth samples can repeat a silhouette. Sample adjacent pixels and reject large depth gaps. |
| Shadows disappear during animation | Ensure the swept bounds fit the light camera. Set `shadowCenter` and `shadowRadius` in the same units. |
| A slow camera appears fast in a still test | Measure separate idle, action and moving-camera windows. Report actual viewport and device. |
