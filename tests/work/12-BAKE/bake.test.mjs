import { test } from 'node:test';
import assert from 'node:assert/strict';
import { bakeMaterial } from '../../../skills/build-html-3d/exporters/bake/index.mjs';

const pixel = (map,i) => [...map.rgba.slice(4*i,4*i+4)];

test('linear samples, frozen animation, tangent map and seam dilation', () => {
  const result = bakeMaterial({ baseColor: [0.5,0,1,0.25], roughness: 0.5, metallic: 0.8 },
    { width: 8, height: 1, padding: 1, supersample: 2, animated: true, time: 2,
      sample: ({u,v,time}) => (u < 0.25 || u >= 0.75) ? {
        emissive: [time/8,v,0], normal: [0,0.6,0.8], occlusion: 0.2,
      } : null });
  assert.match(result.losses[0], /frozen at 2/);
  assert.equal(result.baseColor.colorSpace, 'srgb');
  assert.equal(result.orm.colorSpace, 'linear');
  for (const i of [0,1,2,5,6,7]) {
    assert.deepEqual(pixel(result.baseColor,i), [188,0,255,64]);
    assert.deepEqual(pixel(result.emissive,i), [137,188,0,255]);
    assert.deepEqual(pixel(result.orm,i), [51,128,204,255]);
    assert.deepEqual(pixel(result.normal,i), [128,204,230,255]);
    assert.deepEqual(['occlusion','roughness','metallic'].map(k => pixel(result[k],i)[0]), [51,128,204]);
  }
  assert.deepEqual(pixel(result.baseColor,3), [0,0,0,0]);
});

test('preserve unlit factors and report unsupported inputs', () => {
  const m = { baseColor: [0,1,0,1] };
  const fallback = bakeMaterial(m, { width: 1, viewDependent: true, sample: () => assert.fail() });
  assert.match(fallback.losses[0], /View-dependent/);
  assert.deepEqual(pixel(fallback.baseColor,0), [0,255,0,255]);
  assert.throws(() => bakeMaterial(m, { sample: () => ({shadow: 0.1}) }), /unlit/);
  assert.throws(() => bakeMaterial(m, { sample: null }), /sampler/);
  assert.throws(() => bakeMaterial(m, { sample: () => null, width: 1 }), /resolution/);
  assert.throws(() => bakeMaterial(m, { width: 1e9 }), /budget/);
  assert.throws(() => bakeMaterial(m, { sample: () => ({occlusion: NaN}) }), /channel/);
  const controller = new AbortController();
  assert.throws(() => bakeMaterial(m, { signal: controller.signal, sample() {
    controller.abort();
    return {};
  } }), { name: 'AbortError' });
});
