# FBX application check

Run from a source checkout with trusted local Playwright Core, Chrome and
Three.js. Set HTML3D_PLAYWRIGHT, CHROME_PATH and HTML3D_THREE to the local
module, executable and Three.js package root. Use the [fixture pair](../fixtures/calibration.md)
and the [profiles](../../../exporters/fbx/profiles/README.md). Move each
output folder intact before testing. Use a separate fresh output per case.

```sh
node tests/engine/fbx/check.mjs INPUT/scene.fbx NEW_OUTPUT fan
node tests/engine/fbx/check.mjs INPUT/scene.fbx NEW_OUTPUT ruler
```

The browser runs offline with a file allowlist. Inspect report.json and both
captures. Reject deviations above 0.00001 in metres or unit vectors. Two
negative controls inject a hundredfold scale error and remove the hinge
parent in the measured records.

| Blender 5.2.6 to Three.js r187 in Chrome 159 on Windows x64 | GLB | glTF |
| --- | --- | --- |
| Static ruler | 26 meshes, 3 slots across model, 20 cm | Same |
| Hard box and mirrored triangles | Six normals, opposite signed UV areas, reflected normals | Same |
| Nested pivot | Hinge (2,3,-6) cm, arm (4,3,-6) cm | Same |
| Rigid fan | 183 textured meshes, 9 materials, 32.16 cm tall | Same |
| Playback | 2 s, five samples, 20.6 cm rotor center, fixed guard | Same |

This application loads diffuse maps and a subset of other images. Reconnect
packed masks manually. Do not infer shader agreement or engine compatibility.
If conversion fails, keep the previous folder intact. Open the trusted source
in a clean Blender scene, set metric units, 30 fps and frames 0 through 60
for the measured fan. Check transforms, slots and the active action. Unpack
images beside a new output, use the [tested axis and unit settings](../../../contracts/adapters-v1/README.md)
and export with relative paths. Inspect all texture references and repeat
these checks. A manual export lacks the adapter report. Retain the original
portable package if the target requires that report.
