# Asset snapshot v1

Use `snapshotAsset(scene, options)` in `scripts/export/asset.mjs` with a trusted scene
at the desired pose. It updates world transforms, copies visible draws and their
ancestors in author order, and returns a JSON-compatible object. Use
`validateAsset(asset)` after reading JSON. It returns the same object or throws.
Only numeric version 1 is accepted. Rebuild older snapshots from the design.
Unknown fields are rejected outside extras, material descriptors and ID keys.

- The root contains version, name (scene title), positive metresPerUnit, nodes,
  meshes, materials, idMap and extras. Cameras and selectionSets are optional.
  All array references start at zero. Keep source Z-up, right-handed coordinates.
  Apply axis and unit conversion once at export.
- Each node uses its exact source string id as name. idMap maps that string to
  its snapshot node index. Recompute mappings after filtering or adding export
  roots. A parent index always points backward or is null. The local matrix
  stores 16 column-major numbers, positive determinant, translation at 12–14.
  Compose parent world × local. Preserve group nodes as animation pivots.
  Extras include numeric tag and shadow cast flag.
- mesh is null for groups, otherwise an index. Instances reuse the same mesh
  object by identity, named for its first visible draw. Mesh positions and
  normals are flat xyz arrays, bounds.min and bounds.max are exact local xyz
  extrema, open records surface topology. Each primitive supplies triangle
  indices, a dense zero-based slot and corners. Optional corners.uv0, uv1 and
  normals hold two, two and three numbers per index in traversal order.
  Corner normals override vertex normals. Stored geometry stays unsplit.
- Node materials maps each slot to a root material index. Groups use [].
  The default materialOf(node) copies source finish JSON. Supply a callback
  returning portable material JSON to convert instead. Descriptor validation,
  UV diagnostics and triangle quality checks belong to downstream stages.
  Pass only shareable JSON. Extras and materials can be retained by exporters.
- Options extras, selectionSets and cameras are cloned. A selection set has
  a name and nonempty nodes index list. A camera has name, local under the
  source world (looks down local −Z, +Y up), type and a matching projection
  object. Use perspective with yfov in radians and aspectRatio or orthographic
  with xmag and ymag half-extents. Both require 0 < znear < zfar. Convert all
  projection distances from source units to metres when writing glTF.

See [executable examples](asset.test.mjs) for shared geometry, multiple
material slots, a nested scaled pivot and camera metadata.
