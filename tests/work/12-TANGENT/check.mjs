import test from 'node:test';
import assert from 'node:assert/strict';
import { readAsset } from '../../interchange/reader/index.mjs';
import { resource, load } from '../../../skills/build-html-3d/scripts/source.mjs';
import { snapshotAsset } from '../../../skills/build-html-3d/scripts/export/asset.mjs';
import { splitCorners, projectUV } from '../../../skills/build-html-3d/scripts/export/uv.mjs';
import { generateTangents } from '../../../skills/build-html-3d/scripts/export/tangents.mjs';

function blade() {
  return splitCorners({
    positions: [0,0,0, 1,1,0, 0,2,0, -1,1,0],
    normals: [0,0,1, 0,0,1, 0,0,1, 0,0,1],
    primitives: [{ indices:[0,1,2,0,2,3], slot:0, corners:{
      uv0:[0,0, 1,0, 1,1, 0,0, 1,1, 1,0]
    }}]
  });
}

// Independent fixed GLB swatch for exercising the actual binary frame.
function swatch(m) {
  const doc = {
    asset:{version:'2.0'}, scenes:[{nodes:[0]}], nodes:[{mesh:0,scale:[2,3,4]}],
    meshes:[{primitives:[{indices:4, attributes:{POSITION:0,NORMAL:1,TANGENT:2,TEXCOORD_0:3}}]}],
    buffers:[], bufferViews:[], accessors:[]
  };
  const data = Buffer.alloc(312);
  let offset = 0;
  for (const [i,values] of [m.positions,m.normals,m.tangents,m.uv0,m.primitives[0].indices].entries()) {
    doc.bufferViews.push({buffer:0,byteOffset:offset,byteLength:4*values.length});
    doc.accessors.push({bufferView:i,componentType:i===4 ? 5125 : 5126,count:6,
      type:['VEC3','VEC3','VEC4','VEC2','SCALAR'][i]});
    for (const x of values) offset = i===4 ? data.writeUInt32LE(x,offset) : data.writeFloatLE(x,offset);
  }
  Object.assign(doc.accessors[0],{min:[-1,0,0],max:[1,2,0]});
  doc.buffers.push({byteLength:data.length});
  const str = JSON.stringify(doc), size = Math.ceil(str.length/4)*4;
  const header = Buffer.alloc(28+size,32);
  header.write('glTF');
  header.writeUInt32LE(2,4);
  header.writeUInt32LE(header.length+data.length,8);
  header.writeUInt32LE(size,12);
  header.write('JSON',16);
  header.write(str,20);
  header.writeUInt32LE(data.length,20+size);
  header.writeUInt32LE(0x004e4942,24+size);
  return Buffer.concat([header,data]);
}

test('independent reader shades both halves of a mirrored nonuniformly scaled blade', () => {
  const m = generateTangents(blade());
  const { get, world } = readAsset(swatch(m));
  function probe(green) {
    for (let i=0; i<6; i++) {
      const [x,y,,w] = get(2,i), dx = x*world[0][0], dy = y*world[0][5];
      const d = Math.hypot(dx,dy), sign = i<3 ? 1 : -1;
      // Local +U follows (+/-1,1,0), +V points back toward the center.
      const nx = -dy*w*green/d, ny = dx*w*green/d;
      assert.ok(Math.abs(nx+sign*3*0.6/Math.sqrt(13)) < 1e-6,'red normal probe');
      assert.ok(Math.abs(ny-2*0.6/Math.sqrt(13)) < 1e-6,'green normal probe');
    }
  }
  probe(0.6);
  assert.throws(() => probe(-0.6),/normal probe/);
  m.tangents[0] = 0;
  assert.throws(() => readAsset(swatch(m)),/Tangent basis/);
});

test('invalid triangles fail before serialization', () => {
  for (const mutate of [
    m => m.positions.fill(0),
    m => m.uv0.fill(0),
    m => m.primitives[0].indices[1] = 999,
    m => m.normals.fill(0),
    m => m.positions[0] = NaN,
    m => m.primitives[0].indices[3] = 0
  ]) {
    const m = blade();
    mutate(m);
    assert.throws(() => generateTangents(m));
  }
});

test('default projections produce finite orthonormal frames across all six scenes', () => {
  for (const id of ['fan','starter','signal','headland','relay','orrery']) {
    for (const mesh of snapshotAsset(load(resource('assets/examples/'+id+'.js'))).meshes) {
      const { tangents:t, normals:n } = generateTangents(splitCorners(projectUV(mesh)));
      for (let i=0,j=0; i<t.length; i+=4,j+=3) {
        assert.ok(Math.abs(Math.hypot(t[i],t[i+1],t[i+2])-1) < 1e-6);
        assert.ok(Math.abs(t[i]*n[j]+t[i+1]*n[j+1]+t[i+2]*n[j+2]) < 1e-6);
        assert.equal(Math.abs(t[i+3]),1);
      }
    }
  }
});
