import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';

const read = name => JSON.parse(readFileSync(new URL(name, import.meta.url), 'utf8'));
const example = read('valid.json');
function checkUnits(m) {
  assert.equal(m.version, 1, 'unsupported version');
  assert.ok(Number.isFinite(m.metresPerUnit) && m.metresPerUnit > 0);
  const factors = { mm: 0.001, cm: 0.01, m: 1 };
  if ('sourceUnit' in m) assert.equal(factors[m.sourceUnit], m.metresPerUnit, 'unit conflict');
  assert.ok(Object.hasOwn(factors, m.settings.units));
  return m.metresPerUnit / factors[m.settings.units];
}
assert.throws(() => checkUnits(read('invalid.json')), /unit conflict/);
assert.throws(() => checkUnits({ ...example, version: 2 }), /unsupported version/);
assert.equal((example.bounds.max[0] - example.bounds.min[0]) * checkUnits(example), 20);

const svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 61 61"><g data-part="1"><path d="M20.5 20.5h20v20h-20Z" fill="none" stroke="black"/></g></svg>';
const expected = { front: [40.5, 20.5], right: [20.5, 20.5], top: [40.5, 40.5] };
assert.deepEqual(example.views.map(v => v.id), Object.keys(expected));
for (const { id, origin, width, height, right, up, forward, ppu } of example.views) {
  const [u, v] = expected[id];
  const point = origin.map((o, i) => o + right[i] * (u - width / 2) / ppu
    + up[i] * (height / 2 - v) / ppu + forward[i] * 3);
  assert.deepEqual(point, [1, -1, 1]);
  const file = example.files.find(entry => entry.view === id);
  assert.equal(file.path, id + '-lines.svg');
  assert.equal(file.bytes, Buffer.byteLength(svg));
  assert.equal(file.sha256, createHash('sha256').update(svg).digest('hex'));
}
