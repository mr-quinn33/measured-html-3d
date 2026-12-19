# Rigid fan assembly

Use Unreal 5.8.4 with Sequencer Scripting, Level Sequence Editor and the
GLB import prerequisites. Work only in a fresh blank test level. Add both
the import and assembly folders to Python's search path. After import and
optional materials, before saving the map, run the following in the editor.

```python
from measured_assembly import assemble
rig = assemble(scene, sockets={"Axle": ("rotor", (0, 0, 0))})
print(rig["mobile"], rig["report"])
```

The call saves the new Assembly map before binding the rotor, then saves
the sequence player and markers in that same map. Do not call save_map
again. Close and reopen the saved level to check playback.

Open Spin in Sequencer. Inspect frames 0, 15, 30, 45 and 60. A linear
quaternion clip about local Z becomes continuous yaw, including the turn
past 360 degrees. The last sample occupies one frame. Spin is set to
auto-play once. The rotor subtree moves. The guard and support remain
static. Explicit cast flags determine shadows. Socket offsets use parent
local Unreal centimetres. Markers are empty attached actors so instances
can have distinct sockets. Attach accessories to the marker with relative
transform preserved. These are level attachments, not mesh sockets.

## Additional authored hints

The measured fan has no authored collision, lightmap or LOD metadata.
The helper disables collision, keeps base geometry and expects dynamic
lighting. It reports these decisions. For other needs use this manual
recipe on fresh project copies. Do not edit a shared mesh in place.

1. For a named, stationary proxy duplicate the target mesh, replace it on
   the intended actor and open Static Mesh Editor. Remove generated
   collision. Add a simplified box or capsule only if it matches the
   specified shape. Enter the supplied local dimensions, rotation and
   center in centimetres. Enable Query Only on the component and set
   the desired channel responses. Check simple collision visualization
   and a line trace. Leave unrecognized shapes disabled and record them.
2. For explicit, consecutive detail levels with matching pivot and slots,
   use the mesh editor LOD import menu in ascending order, starting at
   LOD 1. Apply the supplied screen sizes. Inspect each forced LOD and
   restore automatic selection. Report gaps or differing slot counts
   and retain LOD 0 until corrected.
3. For static baked lighting require a separate nonoverlapping UV set.
   Check lightmap density, select that channel as Light Map Coordinate
   Index and set the requested resolution on the copy. Without that
   channel retain dynamic lighting. Never bake the spinning rotor.

These manual extensions are unverified. The automated recipe accepts
only a single linear rotor clip sampled on the 30 fps grid and assumes
the parent-first actor ordering returned by the importer.
