# Optional transfer targets v1

The portable package and its manifest remain the source of record. No adapter,
engine or installation is required for the offline viewer. Use trusted local
exports only. Preserve the package so a failed conversion is reversible.

## Capability matrix

Windows x64 build 26300, Node 24.18.0. Results below describe a converter
probe, separate from downstream profile and application acceptance.

| Path | Environment and settings | Result and boundary |
| --- | --- | --- |
| Animated GLB to scene | Blender 5.2.6 LTS (7ff2de0bb2c1), factory empty, metric, fps 30, built-in glTF importer defaults | Fan produced 198 objects, 9 materials and one Motion action spanning frames 0–60. |
| Scene to binary FBX | Same install, mesh and empty objects, forward -Z, up Y, global scale 1, apply units, FBX_SCALE_UNITS, face smoothing, tangent space, bake scene 0–60 step 1, simplification 0, NLA strips and all-actions off | Binary written with a Unicode stem containing spaces. Relative references, 21 extracted PNGs. Validate binding, slots, dimensions and playback separately. |
| Default packed image copy | Same scene, COPY with packed GLB images and shared meshes | Reject even on successful exit. Missing textures and material index warnings. |
| GLB or FBX to editor | Unreal Engine 5.8.4 CL 58902052, bundled Interchange Editor 1.0, separate fresh destinations | Installed target only. Neither route certified here. |
| Other inputs | External glTF, static or combined FBX, other tool builds, OS or GPU | Outside this probe. Test independently. |

Reproduce with the measured fan exported as animated GLB over two seconds.
Use a clean offline background session with auto-execution disabled. Inspect
the imported action range before export. For each mesh with multiple users,
copy the geometry before assigning its object's ordered materials to data
slots. Write packed image bytes to unique adjacent files and set each image
path to its file. Export with RELATIVE paths into fresh staging. Move the
whole folder and inspect it in a separate reader on a machine without the
source. Keep the image role map even for unused images. FBX cannot guarantee
portable packed masks, shader graphs, transparency or custom viewer behavior.
Combined geometry forfeits part pivots and independent motion.

## Import agreement

- Start with a new test project. Preview each route independently. For
  Interchange use static meshes, no combine, preserve hierarchy and pivots,
  identity offsets, uniform scale 1, no automatic collision, no generated
  LODs. For FBX enable scene and unit conversion and disable forced front X.
  For GLB let the translator map metres into centimetres. Record unavailable
  switches and actual pipeline settings. A custom assembly may instead
  translate local geometry and transforms once, bypassing translator scaling.
- glTF is right-handed +Y up in metres. FBX probe stores Y up and declares
  UnitScaleFactor 100. The probe reads 32.16 cm high, rotor Y 20.6 cm,
  594 tracks over two seconds in a separate geometry reader. Unreal is left-handed +Z up in centimetres. Expect glTF (x,y,z)
  to become (x,z,y) × 100 in the direct route. Check front and lateral signs against the asymmetric reference after import.
  One metre must measure 100 cm. Check winding after reflection. Do not add
  a second factor of 100. Compare parent-local hinges, normals and sampled
  world landmarks before accepting motion. A static mesh alone cannot play
  a rigid clip.
- Select an empty child under /Game, e.g. /Game/Transfer/FanGLB or
  /Game/Transfer/FanFBX. Map mesh, material, texture and assembly IDs into
  distinct asset namespaces under that root. Use deterministic ASCII letters,
  digits and underscores with a letter prefix. Retain source IDs separately.
  Disambiguate duplicate labels by stable ID. Reject duplicate IDs, traversal,
  redirects, case-folded conflicts and existing targets before any write.
  Never overwrite by default. An explicit update requires ownership records,
  a diff, preserved artist overrides and a restorable backup.
- Preserve instance transforms even if material splits require geometry
  copies. Map explicit socket IDs to parent-local transforms. Use only named,
  validated collision proxies and ordered authored LODs attached to a known
  part. Report absent hints, unsupported shapes, missing parents or gaps.
  Do not infer physics from a display name.
- Use an explicit trusted local executable and verify version and required
  operators before processing. If unavailable or untested, retain the GLB,
  provide setup guidance and mark the route unverified. No automatic download.
  Run only in fresh staging with bounded time and logs. On cancellation,
  failure or incomplete output discard staging and preserve previous results.
- Report source hashes, tool versions, settings, ID and destination mappings,
  hints, omissions, texture roles, measured deviations and diagnostics.
  Record converter, independent reader, editor import, playback and packaged
  runtime outcomes separately per route. A missing check remains untested.
- Supply only adapter sources and cleared fixtures. Blender's bundled notice
  identifies GPL v2 or later. Unreal requires the user's own licensed install.
  Do not include binaries, engine content, plug-ins or third-party dependencies.
  Omit anything with unclear distribution rights and document the missing
  prerequisite. Check input and output rights before sharing assets.
