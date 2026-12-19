import assert from 'node:assert/strict';
import test from 'node:test';
import { inflateSync } from 'node:zlib';
import { readFileSync } from 'node:fs';
import { masks } from '../../../skills/build-html-3d/scripts/export/masks.mjs';
import { snapshot } from '../../../skills/build-html-3d/scripts/export/pose.mjs';
import { raster } from '../../../skills/build-html-3d/scripts/export/raster.mjs';
import { views } from '../../../skills/build-html-3d/scripts/export/views.mjs';
import { hit } from '../../fixtures/measure/expected.mjs';

// Independent reader of unfiltered RGB8 PNG rows. Forbid color conversion metadata.
function pixels({ data }, width, height) {
  assert.equal(data.toString('hex', 0, 8), '89504e470d0a1a0a');
  assert.equal(data.readUInt32BE(16), width);
  assert.equal(data.readUInt32BE(20), height);
  assert.deepEqual([...data.subarray(24, 29)], [8, 2, 0, 0, 0]);
  let offset = 8;
  const chunks = [];
  const payloads = [];
  while (offset < data.length) {
    const n = data.readUInt32BE(offset);
    chunks.push(data.toString('ascii', offset + 4, offset + 8));
    payloads.push(data.subarray(offset + 8, offset + 8 + n));
    offset += n + 12;
  }
  assert.deepEqual(chunks, ['IHDR', 'IDAT', 'IEND']);
  const rows = inflateSync(payloads[1]);
  const stride = 1 + width * 3;
  assert.equal(rows.length, stride * height);
  for (let y = 0; y < height; y++) assert.equal(rows[y * stride], 0);
  return (x, y) => rows.readUIntLE(stride * y + x * 3 + 1, 3);
}

for (const name of ['rod', 'occluded']) test(name + ' versus measured half-space rays', () => {
  const scene = snapshot(readFileSync(new URL('../../fixtures/measure/' + name + '.js', import.meta.url), 'utf8'));
  const width = 120, height = 80;
  const cameras = views({ min: [-5, -1.99, -3], max: [5, 2.01, 3] }, { width, height, margin: 10 });
  if (name === 'occluded') assert.equal(scene.materials.length, 1);
  for (const view of cameras) {
    assert.equal(view.ppu, 10);
    const entries = masks(raster(scene, view), view);
    assert.deepEqual(entries.map(e => e.role), ['mask', 'part', 'material']);
    assert.ok(entries.every(e => e.view === view.id));
    const [mask, part, material] = entries.map(e => pixels(e, width, height));
    const names = new Map();
    for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
      // Shift Y by .01 cm to avoid tangent samples on the wire's circular rim.
      const u = (x - 59.5) / 10 + (view.id === 'right' ? 0.01 : 0);
      const v = (39.5 - y) / 10 + (view.id === 'top' ? 0.01 : 0);
      const expected = hit(name, view.id, u, v);
      const p = part(x, y), m = material(x, y);
      assert.equal(mask(x, y), expected ? 0xffffff : 0);
      if (!expected) {
        assert.equal(p, 0);
        assert.equal(m, 0);
        continue;
      }
      const item = scene.parts.find(row => row.id === p);
      assert.equal(item.name, expected.id);
      assert.equal(item.material, m);
      assert.ok(scene.materials.some(row => row.id === m));
      names.set(item.name, (names.get(item.name) ?? 0) + 1);
      if (view.id === 'front' && item.name === 'wire') assert.equal(x, 60);
    }
    if (view.id === 'front' && name === 'rod') assert.equal(names.get('wire'), 40);
    if (name === 'occluded') assert.equal(names.has('behind'), view.id !== 'front');
  }
});

test('RGB24 byte order, overflow and inconsistent samples', () => {
  const v = { width: 1, height: 1, id: 'front' };
  const samples = { part: [0xabcdef], material: [0xffffff], depth: [1] };
  assert.deepEqual(masks(samples, v).map(e => pixels(e, 1, 1)(0, 0)), [0xffffff, 0xabcdef, 0xffffff]);
  for (const change of [{ part: [0x1000000] }, { material: [0] }, { depth: [0] },
    { part: [] }, { depth: [NaN] }, { material: [1.5] }])
    assert.throws(() => masks({ ...samples, ...change }, v), /Invalid/);
});
