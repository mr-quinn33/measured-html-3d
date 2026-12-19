# Rehearse the FBX calibration pair in Unreal

Use trusted, unmodified test packages with ordinary local paths. This
fixture-specific check targets Blender 5.2.6 and Unreal Editor 5.8.4
Interchange FBXSDK. It requires the optional FBX provider and Unreal
helpers. Work in a disposable project with default Interchange settings
and editor Python enabled. Enable Sequencer scripting for the fan.
Keep Python assertions enabled.

1. Export the calibration ruler as static and fan as rigid under INPUT
   in ruler-animated and fan-animated respectively. Use the complete
   provider folders including scene.fbx, report.json and media. Move
   them away from the export location before testing.
2. Choose an existing empty OUTPUT outside the project Content folder.
   Run Blender with the following arguments, replacing INPUT and OUTPUT
   with absolute directories. Inspect both READY lines.

```text
-b --factory-startup --disable-autoexec --offline-mode --python-exit-code 1 -P flatten.py -- INPUT OUTPUT
```

3. Add this script folder and the Unreal import, assembly and materials
   helper folders to the editor Python search path for this session only.
   Start with a fresh empty level per family. With INPUT and OUTPUT as
   Python Path objects and family set to ruler or fan, use a new empty
   destination each time.

```python
from measured_fbx import load_fbx
from measured_import import save_map
from measured_materials import apply_materials
from measured_assembly import assemble

result = load_fbx(OUTPUT / family, INPUT / (family + "-animated"),
                  "/Game/Transfer/Check" + family)
materials = apply_materials(result)
assert not materials["warnings"]
if family == "fan":
    motion = assemble(result)
else:
    save_map(result)
```

The native Blender reader samples parent-local transforms and rotor keys
at imported frames 1–61, restores centimetre Z-up local coordinates and
writes a geometry-only Parts.fbx. Unreal imports these meshes through
Interchange. The Python helper rebuilds actors from layout.json and
uses original FBX sidecars for slot, texture and sampler data. The
in-memory dictionary called gltf supplies metadata for shared helpers.
No GLB is read. This tests a normalized FBX workflow. It does not test
direct scene import, native FBX material translation or imported animation
tracks inside Unreal. Instances become independent meshes.

Require 26 ruler and 183 fan meshes with one material instance per mesh,
20 × 2 × 1 cm ruler size, hinge at (2, −6, 3) and arm center at
(4, −6, 3) cm. Compare the stationary guard, 20.6 cm rotor height and
five half-second blade positions with the reference. Check editor and
packaged results separately. After failure use a new empty test destination
and regenerate the complete pair. Discard the disposable project after QA.
