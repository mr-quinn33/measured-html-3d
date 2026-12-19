# Find the first failing step

EN / [zh-CN](README.zh-CN.md)

1. **No file?** Check Node 20+, the repository root and the output folder. If the file exists, choose a new name. If the design fails validation, run `check` and fix the first error, including duplicate IDs or nonpositive dimensions.
2. **Blank page?** Audit the HTML with the matching builder. If it differs, preserve the original and review extracted source before rebuilding. If it matches and you trust it, check WebGL 2 availability, browser console and `window.html3dError`. Compare with [starter](../../examples/starter.html) on the same device.
3. **Wrong pose?** If the pivot moves, inspect the parent transform and local origin. If only the export looks wrong, check the initial pose and importer axis and unit settings. Browser controls, live motion and procedural shading stay in HTML.
4. **Slow frames?** Compare a stationary view and motion at equal viewport and pixel density. More triangles, shadow resolution and display pixels can increase cost. Try a smaller `maxDpr` or `shadows: 0` separately. Record the GPU, viewport and frame times. There is no universal frame rate guarantee.

[Return to the lamp](../start/README.md) · [Get help](../../SUPPORT.md) · [Report security concerns privately](../../SECURITY.md)
