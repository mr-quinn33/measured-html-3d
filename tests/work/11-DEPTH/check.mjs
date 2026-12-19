import assert from 'node:assert/strict';
import { inflateSync } from 'node:zlib';
import { readFileSync } from 'node:fs';
import { snapshot } from '../../../skills/build-html-3d/scripts/export/pose.mjs';
import { views } from '../../../skills/build-html-3d/scripts/export/views.mjs';
import { raster } from '../../../skills/build-html-3d/scripts/export/raster.mjs';
import { surface } from '../../../skills/build-html-3d/scripts/export/surface.mjs';
for (const name of ['scaled','ruler']) {
  const s = snapshot(readFileSync('tests/fixtures/measure/'+name+'.js','utf8'));
  const [v] = views(s.bounds,{width:201,height:101,ids:[name==='scaled'?'back':'front']});
  const hits = raster(s,v);
  const [depth,preview,normal] = surface(hits,v);
  const raw = ({data:b}) => inflateSync(b.subarray(41,41+b.readUInt32BE(33)));
  const d = name==='scaled' ? v.origin[1]-3 : -v.origin[1];
  const error = Math.abs(depth.data.readFloatLE(10150*4)-d)/d;
  assert.ok(error<=2**-24);
  assert.equal(depth.data.readFloatLE(0),0);
  assert.equal(raw(preview)[1],0);
  const j=50*604+301;
  const n=[...raw(normal).subarray(j,j+3)].map(c=>c/127.5-1);
  const dot=name==='scaled' ? (n[0]+4*n[1])/Math.sqrt(17) : -n[1];
  const degrees=Math.acos(dot/Math.hypot(...n))*180/Math.PI;
  console.log(name,error,degrees);
  assert.ok(degrees<1);
  hits.depth[0]=Infinity;
  assert.throws(()=>surface(hits,v),/range/);
}
