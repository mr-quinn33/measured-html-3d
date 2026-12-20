# Match a silhouette without shipping the image

Confirm [permitted uses](input-routing.md) first. Preserve the requested crop and record the image size and projection. Pick a measurable contour and one landmark to withhold before fitting. Mark observed dimensions separately from inferred scale and invented surfaces.

## A front elevation

A 600 × 480 drawing shows a squared portal 360 pixels wide and tall. The opening is 240 pixels wide. Assume six units across. One unit per centimetre is an illustrative choice. The front view cannot establish real size, depth, finish or the shape of the back. Start with two equal posts and a seated lintel. Try two units of depth and a plain closed back on each solid.

1. Use the [landmark format](reconstruction.md) and run `node "$SKILL_DIR/scripts/html3d.mjs" fit points.json`. For a known straight elevation, fix yaw and pitch at zero. Solve only span and horizontal and vertical target coordinates from the outer corners. An orthographic view cannot constrain viewing distance.
2. Keep the upper right **inside** corner out of the solve with `"holdout":true`. At 60 pixels per unit and a portal centred in the image, the corner should land at (420, 120). Compare the corresponding rendered corner at the same viewport. If the outline fits but this misses, check post width and cap height before changing the lens.
3. Save the fitted camera as the first view. Check the silhouette, open space and post contacts. Use an external local overlay if allowed. Only when temporary embedding is explicitly permitted, build a separate private preview with `--reference` and use Compare. The preview contains the image even with comparison switched off.
4. Turn behind the model to check the inferred depth, open passage and rear faces. Use [registered drawings](exports.md) to inspect front, right and back at one scale. A tidy rear view still represents a design choice.
5. Rebuild from reviewed source without the private attachment. Check the audit reference flag is false, inspect source and output for embedded data, notices and private paths, then reopen the renamed file alone. Report the measured error, scale assumption and any unobserved features.
