import { test } from 'node:test';
import assert from 'node:assert/strict';
import { portableMaterial, materialOf } from '../../skills/build-html-3d/scripts/export/material.mjs';

test('portable swatches and normalized bindings', () => {
  assert.deepEqual(portableMaterial(), {
    version: 1, baseColor: [1, 1, 1, 1], metallic: 0, roughness: 0.55, emissive: [0, 0, 0],
    doubleSided: false, alphaMode: 'OPAQUE', alphaCutoff: 0.5, normalScale: 1,
    occlusionStrength: 1, textures: {}, losses: [],
  });
  const foil = portableMaterial({ metallic: 1, roughness: 0.15, doubleSided: true,
    textures: { metallicRoughness: { id: 'orm' }, occlusion: { id: 'orm' },
      normal: { id: 'ridge', texCoord: 1, scale: [2, 4], sampler: { wrapT: 33071 } } } });
  assert.deepEqual([foil.metallic, foil.roughness, foil.doubleSided], [1, 0.15, true]);
  assert.deepEqual(foil.textures.normal, { id: 'ridge', colorSpace: 'linear', texCoord: 1,
    scale: [2, 4], sampler: { wrapS: 10497, wrapT: 33071, minFilter: 9987, magFilter: 9729 } });
  assert.deepEqual(portableMaterial(JSON.parse(JSON.stringify(foil))), foil);
  const mask = portableMaterial({ alphaMode: 'MASK', alphaCutoff: 0.4,
    textures: { baseColor: { id: 'leaf' }, emissive: { id: 'glow' } } });
  assert.deepEqual([mask.alphaMode, mask.alphaCutoff], ['MASK', 0.4]);
  for (const t of Object.values(mask.textures)) assert.equal(t.colorSpace, 'srgb');
  const glass = portableMaterial({ alphaMode: 'BLEND', baseColor: [1, 1, 1, 0.2] });
  assert.equal(glass.baseColor[3], 0.2);
});

test('preserve legacy factor convention and report animated water fallback', () => {
  const n = { mat: { rgb: [1, 0.5, 0], emit: 0.5, metal: 0.4 }, mesh: { open: true } };
  const m = materialOf(n);
  assert.deepEqual(m.emissive, [0.5, 0.5 ** 3.2, 0]);
  assert.equal(m.doubleSided, true);
  assert.equal(m.metallic, 0.4);
  assert.deepEqual(m.losses, []);
  const sea = materialOf({ ...n, id: 'sea', tag: 1 });
  assert.match(sea.losses[0], /animation omitted/);
  assert.deepEqual(sea.baseColor, m.baseColor);
});

test('reject nonportable inputs', () => {
  for (const bad of [{ version: 2 }, { roughness: Infinity }, { baseColor: [1, 0, 0, NaN] },
    { alphaMode: 'blend' }, { metallic: -1 }, { doubleSided: 1 }, { shader: 'water' },
    { textures: { normal: { id: 'map', colorSpace: 'srgb' } } },
    { textures: { normal: { id: '../map' } } },
    { textures: { normal: { id: 'map', sampler: { magFilter: 9987 } } } }]) {
    assert.throws(() => portableMaterial(bad));
  }
});
