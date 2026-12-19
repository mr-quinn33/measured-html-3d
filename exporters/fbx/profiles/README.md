# Measured FBX profiles

Follow the adjacent provider guide with a trusted measured GLB or editable
glTF and its original PNG and binary sidecars. Keep the manifest. Run the
provider once per destination. Move the entire output folder together.

| Profile | Output | Limits |
| --- | --- | --- |
| static | Separate meshes and parents, pose at time zero | No animation |
| rigid | One scene take sampled every frame at 30 fps, no simplification | One zero-based rigid clip ending on a frame boundary, maximum 10 minutes. No constraints, controls or skinning |
| combined | Joined static mesh with origin at world zero | Individual pivots, hierarchy, animation and instance identity are lost. Use only for stationary assemblies |

All profiles target Blender 5.2.6. The writer uses metres with FBX unit
factor 100, Y up, forward −Z, face smoothing and regenerated UV0 tangent
space. Preserve explicit normals and check mirrored UVs in the destination.
Apply units once. A reader may normalize local axes, move the first key
to frame one or split shared geometry. Compare world landmarks at equal
elapsed times. Check the fixed guard separately from the moving rotor.

Read report.json under result. The sourceSha256 covers the container only.
Validate external source dependencies against the original manifest.
The parts table maps source IDs to emitted node names, source parents,
mesh names and ordered material slots before any join. Use IDs instead
of display labels. For combined output only the Combined node remains.
Match material names to materials, then texture indices through textures
to images in source order. Verify the recorded hashes before use.

The isolated process overrides Blender's internal media path formatter
during the write so both filename fields contain only adjacent file names.
An incompatible formatter requires a new compatibility test. No installed
scripts are changed. FBX materials are approximate. In the calibration run,
12 of 21 fan images and 3 of 4 ruler images bound automatically on native
FBX reimport. All were retained as sidecars. Reconnect linear ORM channels
(red occlusion, green roughness, blue metallic), linear tangent normals
(+Y source), sRGB base color and emissive manually. Check cutoff, factors,
alpha and two-sided settings. Viewer interactions do not transfer.

For a source-checkout regression use the engine calibration fixtures.
Convert both ruler inputs with static and both fan inputs with rigid.
Also convert a static fan and combined ruler. Relocate all six directories.
Run Blender in a fresh offline background session with factory defaults,
auto-execution disabled, Python exit code 1 and the script
`tests/work/13-FBXDATA/reader.py`. Pass the six relocated directories
after `--`. This checks Blender's native reader independently of its
Python writer. To exercise failure, copy the editable ruler without its
texture folder and verify that static conversion refuses publication.
