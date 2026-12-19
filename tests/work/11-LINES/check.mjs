import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { snapshot } from '../../../skills/build-html-3d/scripts/export/pose.mjs';
import { views } from '../../../skills/build-html-3d/scripts/export/views.mjs';
import { raster } from '../../../skills/build-html-3d/scripts/export/raster.mjs';
import { lines } from '../../../skills/build-html-3d/scripts/export/lines.mjs';
function draw(source,hidden=false) {
  const s=snapshot(source);
  const [v]=views(s.bounds,{width:160,height:120,margin:20,ids:['front']});
  return lines(s,v,raster(s,v),{hidden});
}
const cube = draw("s.box('box',[0,0,0],[2,2,2],'#aabbcc');");
for (const [,x,y,X,Y] of cube.matchAll(/M([\d.]+) ([\d.]+)L([\d.]+) ([\d.]+)/g))
  assert.ok(x===X || y===Y);
assert.match(cube,/M40 20/);
const hinge = readFileSync('tests/fixtures/measure/hinge.js','utf8');
const arm = draw(hinge).split('data-part="4"')[1];
assert.match(arm,/60\.5 /);
assert.match(arm,/99\.5 /);
assert.doesNotMatch(arm,/M20 50L140 50/);
assert.match(draw(hinge,true),/stroke-dasharray/);
