# Portable material v1

Call `portableMaterial(options)` from the skill's `scripts/export/material.mjs` to validate and copy a JSON record. Unknown fields and unsupported versions fail. The result includes every default. For example, a perforated sheet uses

```js
portableMaterial({
  doubleSided: true, metallic: 1, roughness: 0.15, alphaMode: 'MASK',
  textures: { baseColor: { id: 'sheet', scale: [4, 2] } }
})
```

| Field | Default | Interpretation |
| --- | --- | --- |
| version | 1 | Integer contract revision |
| baseColor | [1,1,1,1] | Linear straight RGBA multiplied by decoded texture |
| metallic, roughness | 0, 0.55 | Linear factors multiplied by blue and green respectively |
| emissive | [0,0,0] | Linear RGB times decoded emission, independent of lighting |
| normalScale | 1 | Multiply tangent normal XY by this nonnegative strength before normalization, +Y green |
| occlusionStrength | 1 | Mix from unoccluded white to red channel for indirect light |
| doubleSided | false | When true render both sides and reverse back normals |
| alphaMode, alphaCutoff | OPAQUE, 0.5 | OPAQUE ignores alpha. MASK discards below cutoff. BLEND uses straight alpha |
| textures | {} | Optional bindings listed below |
| losses | [] | Public reason strings for omitted features |

Color components, metallic, roughness, occlusion strength and cutoff range from zero to one. Set metallic and emissive factors to one when the corresponding maps provide full values. Store baseColor and emissive RGB in sRGB with linear alpha. Store normal, occlusion and metallicRoughness as linear data. An ORM image can serve both occlusion and metallicRoughness.

Each binding requires a logical image id beginning with an ASCII letter or digit and continuing with letters, digits, dots, underscores or hyphens. colorSpace defaults to the required srgb or linear value. texCoord selects UV set 0 (default) or 1. Multiply UV by positive scale (default [1,1]) before wrapping. The sampler uses glTF integer enums. wrapS and wrapT default to repeat (10497), with clamp (33071) and mirror (33648) available. magFilter supports nearest (9728) and linear (9729, default). minFilter additionally supports mipmap modes 9984 through 9987, default 9987.

`materialOf(draw)` preserves existing GLB factors including the legacy 2.2 power curve and two-sided open meshes. It reports emission clipping, omitted procedural detail and tagged shader regions. Pass the scene's surface shader in a second argument `{ surface }` to conservatively flag untagged parts too. Headland's animated water becomes a constant finish. Keep the interactive HTML for waves, view-dependent shading and live lighting. Shader source is never serialized here.
