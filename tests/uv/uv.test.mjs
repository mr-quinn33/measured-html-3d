import test from 'node:test';
import assert from 'node:assert/strict';
import { read, load, extract } from '../../skills/build-html-3d/scripts/source.mjs';
import { snapshotAsset } from '../../skills/build-html-3d/scripts/export/asset.mjs';
import { projectUV, splitCorners, inspectUV } from '../../skills/build-html-3d/scripts/export/uv.mjs';

const path = [[0,0,0],[0,0,1],[0.4,0,2],[1,0,2.5]];
const shapes = snapshotAsset(load(`
  const white = '#ffffff';
  s.box('box',[0,0,0],[1,1,1],white);
  s.rod('cylinder',[0,0,0],[0,0,1],1,white);
  s.sphere('sphere',[0,0,0],1,white);
  s.mesh('blade',[[0,0,0],[1,0,0],[2,1,0],[0,1,0]],[[0,1,2],[0,2,3]],white,{open:true});
  s.tube('tube',${JSON.stringify(path)},0.1,white);
`)).meshes;

function compare(mesh, split) {
  for (const [i,p] of mesh.primitives.entries()) {
    const indices = split.primitives[i].indices;
    assert.equal(indices.length,p.indices.length);
    for (let j=0; j<indices.length; j++)
      for (let k=0; k<3; k++)
        assert.equal(split.positions[indices[j]*3+k], mesh.positions[p.indices[j]*3+k]);
  }
}

test('checker across projections preserves triangle order, handedness and seam continuity', () => {
  for (const [i,mode] of ['box','cylindrical','spherical','planar','sweep'].entries()) {
    const m = shapes[i], projected = projectUV(m,{ mode,path });
    const { errors, flipped } = inspectUV(projected);
    assert.deepEqual(errors,[]);
    assert.equal(flipped,0,m.name);
    assert.deepEqual(projected,projectUV(m,{ mode,path }));
    compare(m,splitCorners(projected));
    const colors = new Set(), uv = projected.primitives[0].corners.uv0;
    for (let j=0; j<uv.length; j+=6) {
      const [u,v,w,x,y,z] = uv.slice(j,j+6);
      if (i === 2 || ((i === 1 || i === 4) && uv.slice(j,j+6).some(q => q>1)))
        assert.ok(Math.max(u,w,y)-Math.min(u,w,y) < 0.2);
      for (let a=1; a<12; a++) {
        const b = 12-a;
        colors.add((Math.floor((a*u+b*w+y)*8/13)+Math.floor((a*v+b*x+z)*8/13)) & 1);
      }
    }
    assert.equal(colors.size,2);
  }
});

test('authored UVs, separate lightmap, hard normals, mirror seams and overlap policy', () => {
  const blade = projectUV(shapes[3],{ mode:'planar',set:1 });
  const p = blade.primitives[0];
  assert.throws(() => projectUV(blade,{mode:'authored'}),/absent/);
  p.corners.uv0 = [0,0,2,0,1,1,0,0,1,1,2,0];
  const copy = projectUV(blade,{mode:'authored'});
  assert.deepEqual(inspectUV(copy),{ errors:[], flipped:1, overlaps:1, tiled:true });
  assert.deepEqual(inspectUV(copy,{usage:'unique'}).errors,['overlap','outside UV tile']);
  assert.deepEqual(inspectUV(copy,{set:1,usage:'unique'}).errors,[]);
  const split = splitCorners(copy);
  assert.equal(split.uv0.length,12);
  assert.equal(split.uv1.length,12);
  p.corners.uv0 = p.corners.uv1.slice();
  assert.equal(splitCorners(blade).uv0.length,8);
  p.corners.normals = [0,0,1,0,0,1,0,0,1,0,1,0,0,1,0,0,1,0];
  assert.equal(splitCorners(blade).uv0.length,12);
  p.corners.uv0.fill(0);
  assert.match(inspectUV(blade).errors[0],/degenerate/);
  p.corners.uv0[2] = NaN;
  assert.match(inspectUV(blade).errors[0],/nonfinite/);
});

test('all legacy meshes retain exact vertex positions through box projection and splitting', () => {
  for (const id of ['fan','starter','signal','headland','relay','orrery']) {
    const scene = load(extract(read(new URL('../../examples/' + id + '.html',import.meta.url))));
    for (const mesh of snapshotAsset(scene).meshes) compare(mesh,splitCorners(projectUV(mesh)));
  }
});
