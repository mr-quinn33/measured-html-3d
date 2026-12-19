import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { snapshot } from '../../../skills/build-html-3d/scripts/export/pose.mjs';

const source = (name) =>
  readFileSync(new URL('../../fixtures/measure/' + name + '.js', import.meta.url), 'utf8');

test('subtree retains world pivots, filters hidden meshes and uses tight bounds', () => {
  const hinge = source('hinge');
  const a = snapshot(hinge, { part: 'arm' });
  assert.deepEqual(a.parts.map(p => [p.name, p.parent]), [['base', null], ['pivot', 1], ['arm', 2]]);
  assert.deepEqual(a.parts[1].pivot, [3, -1, 3]);
  assert.deepEqual([...a.bounds.min, ...a.bounds.max].map(v => +v.toFixed(8)), [3, -1.5, 2.5, 9, -0.5, 3.5]);
  assert.deepEqual(snapshot(hinge, { part: 'pivot' }).parts, a.parts);
  assert.throws(() => snapshot(hinge, { part: 'missing' }), /Unknown part/);
  assert.throws(() => snapshot(hinge, { part: 'hidden' }), /No visible/);
  assert.throws(() => snapshot(hinge + "s.pose('base',{visible:false});"), /No visible|bounds/);
});

test('occluded and unpickable instances retain IDs and share finishes', () => {
  const design = source('occluded') + "s.node('behind').pick = false;";
  const a = snapshot(design);
  assert.equal(a.draws.length, 2);
  assert.equal(a.materials.length, 1);
  assert.deepEqual(a, JSON.parse(JSON.stringify(snapshot(design))));
});

test('only opt-in direct replay after exactly one initialization', () => {
  const design = source('scaled') + `
    let frames = 0;
    s.onFrame((t, dt) => s.pose('slope', { at: [t, ++frames, dt] }));
  `;
  assert.match(snapshot(design).losses.join(' '), /Replay unavailable/);
  assert.deepEqual(snapshot(design).parts[0].pivot, [0, 1, 0]);
  assert.throws(() => snapshot(design, { time: 2 }), /Replay unavailable/);
  const seek = design + 's.set({ seekable: true });';
  assert.deepEqual(snapshot(seek, { time: 2 }).parts[0].pivot, [2, 2, 0]);
  assert.throws(() => snapshot(seek, { time: NaN }), /nonnegative/);
  assert.throws(() => snapshot(seek + "s.set({sourceUnit:'m'});"), /units/);
});
