# Measured GLB geometry in Unreal

Use only trusted, locally generated 1.2 animated GLB packages. Start a
disposable Unreal 5.8.4 desktop project with Python Editor Script,
Editor Scripting Utilities and Interchange enabled. Start the full editor,
open a **new blank level**, and add this directory to the editor Python
path. Do not work in an existing production level. Example in Python:

```python
from measured_import import import_bundle, save_map
plan = import_bundle(folder, "/Game/Transfer/Fan")
print(plan["bundle"]["manifest"]["idMap"])
scene = import_bundle(folder, plan["destination"], dry_run=False)
print(scene["actors"]["rotor"].get_actor_location())
# Apply optional materials here. For motion use assemble(scene) IN PLACE OF save_map.
save_map(scene)
```

The preview validates the package and destination syntax without touching
Unreal. Execution requires exclusive use of a new folder under Content.
Existing folders, links, case collisions and invalid path components fail
closed. If interrupted, discard the disposable project or inspect the new
folder before retrying with a fresh destination. Keep the original GLB.
The temporary import source is removed, so do not use editor Auto Reimport.

One primitive per mesh, packed float streams, parent-first local TRS and
the measured World root are required. Geometry is repacked in metres with
the World rotation applied once. Interchange converts to centimetres and
swaps Y/Z. Actor transforms use equivalent source (x, -y, z) in centimetres.
Mesh numbers name the generated assets. Labels are stable source IDs,
including for duplicate display names. Groups have empty mesh components.
This step deliberately strips materials and clips. Expect missing-material
warnings. Simple collision is removed. Use the separate optional steps
for appearance, mobility and motion. No skeletal animation or shear.
