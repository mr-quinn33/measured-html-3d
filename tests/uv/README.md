# Corner UVs

Use projectUV(mesh, options) on an asset v1 mesh. It returns a shallow copy
with a new corner stream in set 0 (default) or 1. Preserve an existing set by
choosing mode authored. Other modes replace that set.

- box chooses the dominant face axis and mirrors negative faces.
- planar projects along axis 0, 1 or 2 (default Z). Use on flat patches.
- cylindrical and spherical wrap around the chosen axis through the bounding
  box center. Use a repeating sampler across the longitude seam.
- sweep takes the original tube path in local space. It uses transported
  frames and nearest ring centers. Keep adjacent rings well separated
  relative to radius and avoid self-intersections. End caps use planar UVs.

Call inspectUV(mesh, { set, usage, overlap }) before splitting. usage tile
permits overlapping charts and coordinates beyond [0,1]. usage unique
flags both as errors. flipped counts negative signed areas separately so
mirrored authoring remains usable. overlaps counts intersecting triangle
pairs within this mesh in raw UV space, excluding edge contacts. For large
tiling meshes use overlap false to skip pair checks. Skipping this check
cannot certify unique packing.

splitCorners(mesh) returns export buffers with flat positions, normals,
uv0 and optional uv1. Its primitives use new indices. This intermediate
is outside the serialized snapshot schema. It preserves triangle order and
duplicates vertices where UVs, normal values or UV handedness differ.
See uv.test.mjs for checker probes, authored UVs and round-trip positions.
