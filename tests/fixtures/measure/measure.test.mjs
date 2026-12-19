import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { load } from '../../../skills/build-html-3d/scripts/source.mjs';
import { cases, hit, pivot } from './expected.mjs';

const scene = (name) => load(readFileSync(new URL(name + '.js', import.meta.url), 'utf8'));
const ray = {
  top: (x, y) => ({ o: [x, y, 50], d: [0, 0, -1] }),
  front: (x, z) => ({ o: [x, -50, z], d: [0, 1, 0] }),
  right: (y, z) => ({ o: [50, y, z], d: [-1, 0, 0] }),
};

function compare(s, name, view, u, v, sample = ray[view](u, v)) {
  const expected = hit(name, view, u, v);
  const found = s.firstHit(sample);
  assert.equal(found?.id, expected?.id, [name, view, u, v].join(' '));
  if (expected) assert.ok(Math.abs(found.t - expected.t) < 1e-6);
}

for (const name of Object.keys(cases)) {
  test(name + ' silhouettes and depths from three directions', () => {
    const s = scene(name);
    assert.equal(s.config.metresPerUnit, 0.01);
    for (const view of Object.keys(ray)) {
      for (let i = -24; i <= 84; i++) {
        for (let j = -16; j <= 27; j++) compare(s, name, view, i / 4 + 0.05, j / 4 + 0.037);
      }
    }
  });
}

test('detect mirrors, swapped axes, shifted pivot, missing wire and wrong units', () => {
  const wedge = scene('wedge');
  assert.throws(() => compare(wedge, 'wedge', 'top', 1, 2, ray.top(7, 2)), /wedge top/);
  assert.throws(() => compare(wedge, 'wedge', 'top', 1, 2, ray.top(2, 1)), /wedge top/);
  const hinge = scene('hinge');
  assert.deepEqual([...hinge.point('pivot')], pivot);
  hinge.pose('pivot', { at: [2, 2, 2] });
  assert.throws(() => compare(hinge, 'hinge', 'front', 3.5, 3), /hinge front/);
  const rod = scene('rod');
  compare(rod, 'rod', 'front', 0.05, 0);
  rod.pose('wire', { visible: false });
  assert.throws(() => compare(rod, 'rod', 'front', 0.05, 0), /rod front/);
  const ruler = scene('ruler');
  const length = () => assert.equal(ruler.config.metresPerUnit * ruler.bounds().size[0], 0.2);
  length();
  ruler.set({ metresPerUnit: 1 });
  assert.throws(length, assert.AssertionError);
});
