# Transfer a measured fan

Install only what you need. The standalone build-html-3d ZIP generates the
same 1.2 assets without Blender or Unreal. The project ZIP includes source
and tests. Extract measured-fbx and measured-unreal separately into fresh
folders. Verify SHA256SUMS against an independently trusted copy first.
Use your own licensed tools. Never execute unreviewed scenes or editor
scripts. No remote service is needed.

## Make a portable source

From the extracted skill with Node 20 or newer, run the following commands.

~~~sh
node scripts/html3d.mjs init sample.js --example fan
node scripts/html3d.mjs asset sample.js fan --preset animated --json
~~~

Keep the entire fan folder. To obtain the calibration pair, run
`node tests/engine/fixtures/generate.mjs NEW_DIR` in the source project
with the test tools listed in tests/engine/fixtures/calibration.md.

## Choose a route

1. **FBX files**. From measured-fbx, run the commands below with absolute
   local paths. Use a trusted Blender 5.2.6 executable, an existing private
   cache, fan/scene.glb and a new output directory. Choose static for the
   ruler or combined to merge static parts and lose individual pivots.
   The editable glTF input needs its BIN and textures. Keep scene.fbx,
   report.json and PNGs together. For manual import use Y up, forward −Z,
   unit conversion once, scale 1, separate meshes and no auto collision.
   Inspect packed maps, transparency and the normal map orientation.
2. **GLB in Unreal**. In a disposable Unreal 5.8.4 project enable Python
   Editor Script, Editor Scripting Utilities, Interchange and Sequencer
   Scripting. Start a blank level. For manual inspection import scene.glb
   into an empty Content folder at scale 1. For the tested assembly use a
   different blank level and fresh destination. Add the import, materials,
   assembly and reimport folders under integrations/unreal to the editor
   Python path for this session. Use the combined example below.
3. **FBX in Unreal**. Use both optional packages. Follow
   tests/engine/unreal/FBX-usage.md in measured-unreal with the calibration
   pair. Blender reads the FBX and writes local meshes plus sampled
   transforms. Interchange imports that normalized FBX. The helper rebuilds
   parts, materials and motion from the accompanying data. Mesh instances
   become copies. Direct scene animation import is unverified.

~~~text
node exporters/fbx/provider/index.mjs BLENDER CACHE
node exporters/fbx/provider/index.mjs BLENDER CACHE INPUT OUTPUT rigid
~~~

## Import the animated GLB once

Set folder to the absolute fan directory. Review the scripts first. Use
this one example instead of running the separate module examples in sequence.
The assembly step saves the map. For a static ruler use a new destination
and replace the rig assignment with `save_map(scene)`.

~~~python
from measured_import import import_bundle, save_map
from measured_materials import apply_materials
from measured_assembly import assemble
from measured_reimport import track, preview, update

scene = import_bundle(folder, "/Game/Transfer/FanA", dry_run=False)
look = apply_materials(scene)
rig = assemble(scene)
state = track(scene)
~~~

Save state as JSON beside your backup. Inspect preview(state, scene["actors"],
new_folder) before applying an update. Follow the reimport guide for rollback.

## Verify and recover

On Windows x64 check the 20 cm rule, hinge (2, −6, 3) cm, rotor height
20.6 cm, fixed guard and two seconds of motion. A 100× error indicates
double conversion. Return to a fresh destination and check unit settings.
If Blender is absent or a map is missing, keep the GLB and regenerate the
whole package. FBX readers can omit ORM. Reconnect red to occlusion, green
to roughness and blue to metallic with sRGB disabled.

For selective GLB updates save the map and tracking record, preview changes
and replace only reviewed movable mesh IDs in a new folder. Preserve
component material overrides. Reopen the prior map and state on failure.
In-place mesh edits need manual review. Rebuild changed hierarchy, materials
or FBX assemblies alongside the original. Never overwrite a working map.
To uninstall, remove the session paths, close the disposable project and
retire only the extracted helper folders after backing up wanted results.
Keep the prior verified skill to reopen earlier work.

See contracts/adapters-v1/README.md for the initial converter probe.
Linux, macOS, other engine versions and arbitrary third-party scenes are
untested. No general shader, skeleton or viewer logic transfer is promised.
