# Edit an existing 3D page

Start with the supplied page and a known-good build. Keep both. Confirm the requested deliverable and whether each dependency may travel with it. Preserve the renderer, input handlers, camera and build process.

1. Find the code that owns scene creation, updates, drawing, resize and disposal. Note the unit convention, up axis, handedness, parent transforms and active camera. Record a view and one working action before editing.
2. Add a measurement at the point where transforms are current. Use the host scene graph and existing interaction state. For example, in Three.js call `part.getWorldPosition(point)` before and after a click. Compare the displacement along the intended axis with a known value in scene units. A parent rotation or scale can make local coordinates misleading.
3. Exercise the actual control and its reverse. Measure an unrelated fixed landmark and repeat at narrow width. Reuse the existing render loop or invalidation callback. Remove any added listeners when the host tears down the scene.
4. Build a separate copy with the project's own tools. For one-file delivery check bundled code, fonts, worker URLs, textures, model loads and notices. Keep authorized license text with the result. Preserve upstream library files unchanged. If a runtime service or restricted resource cannot travel, explain the specific constraint and keep the working host project intact.
5. After source review, move the HTML alone, disconnect networking, open it and repeat the interaction. Watch console errors and all resource attempts. Kit extraction and audit checks apply only to compatible kit pages. Preserve editable host sources separately.
