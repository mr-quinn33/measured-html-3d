import test from 'node:test';
import assert from 'node:assert/strict';
import { load, read, extract } from '../../skills/build-html-3d/scripts/source.mjs';
import { snapshotAsset, validateAsset } from '../../skills/build-html-3d/scripts/export/asset.mjs';

function fixture() {
  const scene = load(`
    s.group('frame',{at:[1,0,0]},()=>{
      s.group('pivot',{at:[0,2,0],scale:[2,3,4]},()=>{
        s.box('red',[0,0,1],[1,1,1],'#ff0000');
        s.box('__proto__',[0,0,2],[1,1,1],'#0000ff');
        s.box('hidden',[0,0,0],[1,1,1],'#ffffff',{visible:false});
      });
    });
  `);
  return snapshotAsset(scene, { selectionSets: [{ name: 'paint', nodes: [2,3] }],
    cameras: [{ name: 'front', local: [...scene.node('frame').local], type: 'perspective',
      perspective: { yfov: 1, aspectRatio: 1, znear: 0.1, zfar: 20 } }] });
}

test('shared mesh, separate paints, stable IDs and nested scaled pivots survive JSON', () => {
  const source = fixture();
  const asset = validateAsset(JSON.parse(JSON.stringify(source)));
  assert.deepEqual(asset, source);
  assert.equal(asset.meshes.length, 1);
  assert.equal(asset.nodes.length, 4);
  assert.equal(asset.idMap.__proto__, 3);
  assert.deepEqual(asset.nodes.map(n => n.parent), [null,0,1,1]);
  assert.deepEqual(asset.nodes[1].local, [2,0,0,0,0,3,0,0,0,0,4,0,0,2,0,1]);
  assert.deepEqual(asset.nodes.slice(2).map(n => asset.materials[n.materials[0]].color),
    ['#ff0000','#0000ff']);
  const mesh = asset.meshes[0], p = mesh.primitives[0];
  const indices = p.indices.splice(0, 3);
  mesh.primitives.push({ indices, slot: 1, corners: { uv0: [0,0,1,0,0,1] } });
  for (const n of asset.nodes.slice(2)) n.materials.push(1);
  validateAsset(asset);
});

test('reject stale, incomplete, unknown and inconsistent data', () => {
  for (const mutate of [
    a => a.version = 0, a => a.version = 2, a => delete a.idMap,
    a => a.extra = {}, a => a.nodes[1].parent = 1, a => a.nodes[0].local[0] = Infinity,
    a => a.nodes[2].materials = [], a => a.meshes[0].bounds.min[0] = 5,
    a => a.meshes[0].primitives[0].indices[0] = -1,
    a => a.meshes[0].primitives[0].corners.uv0 = [],
    a => a.cameras[0].perspective.zfar = 0, a => a.selectionSets[0].nodes.push(99)
  ]) {
    const asset = fixture();
    mutate(asset);
    assert.throws(() => validateAsset(asset), /Invalid asset/);
  }
});

test('legacy designs snapshot deterministically without modifying viewer meshes', () => {
  for (const id of ['fan','orrery','signal','headland','relay','starter']) {
    const scene = load(extract(read(new URL('../../examples/' + id + '.html', import.meta.url))));
    const a = snapshotAsset(scene);
    assert.equal(a.nodes.filter(n => n.mesh !== null).length, scene.draws.filter(n => n.shown).length);
    a.meshes[0].positions[0] = Infinity;
    const b = snapshotAsset(scene);
    assert.deepEqual(b.idMap, a.idMap);
  }
});
