# Calibration pair

From a source checkout run `node tests/engine/fixtures/generate.mjs NEW_DIR` with
Node 24, HTML3D_VALIDATOR pointing to gltf-validator 2.0.0-dev.3.10,
HTML3D_PLAYWRIGHT pointing to playwright-core and CHROME_PATH pointing to Chrome.
Choose a fresh directory under an existing physical parent. Existing outputs
are refused. Treat a missing sha256.json as an incomplete run. Recompute SHA-256
over each listed file before comparing results. Browser pixels can vary by GPU.

Import each model separately at its own origin. Use *-animated for GLB and
*-editable for glTF with sidecars. Keep manifest.json alongside each model.
The static ruler has no clip in either preset. Compare *-views projections
at time zero using their registered camera metadata. measurements.json gives
independent reader results including [seconds,x,y,z,w] quaternion samples.
Author centimetres (x,y,z) become glTF metres (x,z,-y)/100 through the root.
Front faces +Z in glTF, up is +Y and right is +X.

* The closed rule spans 20 × 2 × 1 cm along author axes with 19 one-centimetre
  marks, longer every fifth mark. Keep its hard edges. The right, back and up
  rods extend 8, 6 and 4 cm from (0,4,0). The axes → hinge → arm chain has
  a +90° author Z turn at (2,6,3), placing the arm center at (4,6,3).
* Two finishes use pale #e1ca99 and dark #28282c author colors. The two
  open triangles have their own double-sided dark slot. After export only,
  both display names become mirrors. Match by extras.sourceId. In source
  coordinates mirrorA and mirrorB have normals (-1,-8,4)/9 and (1,-8,4)/9.
  B reflects U with corrected tangent direction and sign. Expect tangent
  signs +1 and -1 respectively before any coordinate conversion.
* Read base color and emissive as sRGB, alpha as linear straight coverage,
  ORM as linear occlusion, roughness and metallic in RGB order, and tangent
  normals as linear +Y with flat sample (128,128,255). Compare baked pixels
  against the independent matrix probes within one byte per channel.
* The measured fan has a 23.058 cm rim diameter, 13.74 cm deck-to-pivot
  rise and shaft centered at (0,0,20.6) in author coordinates. Under
  fan-head the rotor turns locally around Z at −192°/s from −11°.
  At 0, 0.5, 1, 1.5 and 2 seconds expect −11°, −107°, −203°, −299° and
  −395° unwrapped. The five blades retain 72° spacing and the guard stays
  fixed. The optimized clip represents 30 fps sampling without controls.
