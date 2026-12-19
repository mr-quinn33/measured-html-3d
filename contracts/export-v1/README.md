# Registered export, manifest version 1

A package is one snapshot. Its UTF-8 `manifest.json` uses the fields in
[valid.json](valid.json). Numbers must be finite. Reject unknown versions
before interpreting coordinates. Readers may ignore additional fields.

## Scene

- `metresPerUnit` is positive and comes from the design (default 1). Optional
  `sourceUnit` must agree exactly if given (mm 0.001, cm 0.01, m 1).
  `settings.units` is the drawing label unit, one of mm, cm or m. Convert
  scene lengths by multiplying by metresPerUnit and dividing by the target
  factor. Keep full precision until labelling. The [invalid example](invalid.json)
  declares metres for centimetre geometry and must fail. Changing version to
  2 on the valid example must also fail.
- `pose.time` is nonnegative seconds, zero for the authored initial state.
  Only seekable designs may use other times. Report an unavailable replay
  instead of accumulating arbitrary simulation steps. `pose.part` is null
  for the scene or an exact authored ID for a subtree. Hidden ancestors hide
  descendants. Include visible geometry even when fully occluded or unpickable.
  `bounds.min` and `bounds.max` enclose its transformed vertices in world XYZ.
- `parts` indexes instances and groups. Each has unique authored `name`,
  integer `id`, parent part ID or null at a root, material ID or null for
  groups, and a column-major 4×4 affine `world` matrix acting on column
  vectors (parent world times local). World `pivot` is the transformed local
  origin, entries 12–14 counting from zero. Retain necessary ancestors.
  `materials` indexes finishes by ID, permitting shared references and extra
  finish properties. Each table has its own positive IDs up to 16777215.
  Assign deterministically and keep stable across all passes and views.
  Across snapshots match parts by authored name.
- `losses` lists strings describing applicable limitations such as frozen
  motion, omitted interactions, shading approximations and sampling precision.
  Keep export options in `settings`. Reject missing parts, empty geometry,
  inconsistent scales, unresolved references and invalid transforms.

## Projection

Each entry in `views` has a unique ID, integer pixel width and height,
world camera origin at zero depth, orthonormal vectors, shared positive
pixels per scene unit (ppu) and clipping distances near and far in scene
units (0 ≤ near < far). Fit all requested views with margin before rendering.
World coordinates are right-handed and Z-up.

| id | right | up | forward |
| --- | --- | --- | --- |
| front | +X | +Z | +Y |
| right | +Y | +Z | −X |
| top | +X | +Y | −Z |
| left | −Y | +Z | +X |
| back | −X | +Z | −Y |
| bottom | +X | −Y | +Z |

For world point P let Q = P − origin. Continuous pixel coordinates from
the upper left edge and linear depth are

```text
u = width/2  + ppu × dot(Q, right)
v = height/2 − ppu × dot(Q, up)
d = dot(Q, forward)
P = origin + right × (u − width/2)/ppu + up × (height/2 − v)/ppu + forward × d
```

Pixel (i,j) samples (i+0.5,j+0.5). In the example cube, corner A at
(1,−1,1) projects to (40.5,20.5), (20.5,20.5), (40.5,40.5) respectively
in front, right and top, each at depth 3. These geometric projections
do not assume raster coverage at an exact edge. Each side measures 20 mm.
Run `node contracts/export-v1/example.test.mjs` to reproduce.

## Files

List each payload exactly once in `files`, with flat relative `path`,
`role`, `view` ID, integer `bytes` and lowercase hex SHA-256 of raw bytes.
Exclude the manifest itself. Reject traversal, links, collisions, existing
destinations and digest mismatches. Stage before publishing the directory.
Use `<view>-<role>.png` unless specified below. A package may omit passes.

- `beauty`, `clay` are display images, opaque or transparent. Sample all
  numeric maps at the pixel center on the nearest surface without blending,
  dithering or display transforms. Use top-to-bottom rows, left-to-right.
- `mask` is 255 on hits, zero elsewhere. `part` and `material` use byte
  RGB with ID = R + 256 G + 65536 B. Zero is background.
- `depth` uses `<view>-depth.f32`, headerless little-endian IEEE binary32,
  one positive d per hit, zero invalid. Storage rounding alone is at most
  half a representable step (relative error ≤ 2⁻²⁴ for normal values).
  Renderer precision is additional. Use `depth-preview` only for display.
- `normals` encodes world XYZ unit components as RGB bytes rounded from
  127.5 × (component + 1). Discard background via mask, divide by 127.5,
  subtract one and normalize.
- `lines` uses `<view>-lines.svg` in pixel coordinates with part groups.
  `sheet` uses `sheet.svg` or `sheet.png` with null view for the composite.
  The example test supplies exact SVG bytes for the three manifest entries.
