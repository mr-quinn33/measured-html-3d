import { test } from 'node:test';
import assert from 'node:assert/strict';
import { load } from '../../../skills/build-html-3d/scripts/source.mjs';
import { snapshotAsset, validateAsset } from '../../../skills/build-html-3d/scripts/export/asset.mjs';
import { inspectUV } from '../../../skills/build-html-3d/scripts/export/uv.mjs';
import { packAtlas } from '../../../skills/build-html-3d/exporters/atlas/index.mjs';

const input = snapshotAsset(load(`
  for (let i=0; i<2; i++) s.box('box'+i, [i*4,0,0], [1,1,1], i ? '#111111' : '#ffffff');
  s.extrude('shelf', [[0,0],[3,0],[3,1],[2,1],[2,3],[0,3]], 2, 3, '#ffd8aa');
`));

test('preserve instances, groups and UV0 in an independent lightmap', () => {
  const m = input.meshes[0], p = m.primitives[0];
  assert.equal(input.nodes[0].mesh, input.nodes[1].mesh);
  m.primitives.push({ slot: 1, indices: p.indices.splice(0, 6), corners: {} });
  for (const n of input.nodes) if (n.mesh === 0) n.materials.push(n.materials[0]);
  const first = packAtlas(input, { resolution: 'draft', density: 8 });
  const second = packAtlas(first.asset, { resolution: 128, set: 1 });
  assert.deepEqual(second, packAtlas(first.asset, { resolution: 128, set: 1 }));
  validateAsset(second.asset);
  assert.deepEqual(first.asset.meshes[0].primitives[0].corners.uv0,
    second.asset.meshes[0].primitives[0].corners.uv0);
  assert.equal(p.corners.uv0, undefined);
  for (const set of [0,1]) for (const mesh of second.asset.meshes) {
    assert.deepEqual(inspectUV(mesh, { set, usage: 'unique' }).errors, []);
  }
  const { charts, report } = second;
  assert.equal(charts.at(-1).slot, 1);
  assert.ok(report.waste > 0 && report.waste < 1 && report.seams > 0);
  for (const [i, {rect:a}] of charts.entries()) {
    assert.ok(a.x+a.w <= 128 && a.y+a.h <= 128);
    for (const {rect:b} of charts.slice(i+1)) {
      assert.ok(a.x+a.w <= b.x || b.x+b.w <= a.x || a.y+a.h <= b.y || b.y+b.h <= a.y);
    }
  }
  console.log(report);
});

test('reject insufficient space and dilation overrun', () => {
  assert.throws(() => packAtlas(input, { resolution: 8 }), /Insufficient/);
  assert.throws(() => packAtlas(input, { density: 5000 }), /Insufficient/);
  assert.throws(() => packAtlas(input, { dilation: 3 }), /dilation/);
});
