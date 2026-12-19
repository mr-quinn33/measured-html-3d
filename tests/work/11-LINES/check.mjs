import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { snapshot } from '../../../skills/build-html-3d/scripts/export/pose.mjs';
import { views } from '../../../skills/build-html-3d/scripts/export/views.mjs';
import { lines } from '../../../skills/build-html-3d/scripts/export/lines.mjs';
function draw(source,hidden=false) {
  const s=snapshot(source);
  const [v]=views(s.bounds,{width:160,height:120,margin:20,ids:['front']});
  return lines(s,v,{hidden});
}
// An exactly edge-on face between two shallow bevels still has a contour.
const bevel = snapshot("s.extrude('bevel',[[0,-1],[1.8,-1],[2,-.25],[2,.25],[1.8,1],[0,1]],0,2,'#123456');");
const [side] = views(bevel.bounds,{width:248,height:248});
assert.match(lines(bevel,side), /M224 (24L224 224|224L224 24)/);
const cube = draw("s.box('box',[0,0,0],[2,2,2],'#aabbcc');");
for (const [,x,y,X,Y] of cube.matchAll(/M([\d.]+) ([\d.]+)L([\d.]+) ([\d.]+)/g))
  assert.ok(x===X || y===Y);
assert.match(cube,/M40 20/);
const hinge = readFileSync('tests/fixtures/measure/hinge.js','utf8');
const arm = draw(hinge).split('data-part="4"')[1];
assert.match(arm,/M20 70L60 70M100 70L140 70/);
assert.doesNotMatch(arm,/M20 50L140 50/);
assert.match(draw(hinge,true),/stroke-dasharray/);

// Half a pixel of foreground still cuts the correct interval of the arm.
const wire = hinge.replace('[2, 1, 4]','[0.025, 1, 4]');
assert.match(draw(wire),/M20 70L79\.75 70M80\.25 70L140 70/);

// The base is behind the bob. Only the axle covers its top-view silhouette.
const model = snapshot(readFileSync('skills/build-html-3d/assets/examples/starter.js','utf8'));
const id = model.parts.find(p=>p.name==='bob').id;
for (const width of [161,800]) {
  const [v] = views(model.bounds,{width,height:width,ids:['top']});
  const bob = lines(model,v).split('data-part="'+id+'"')[1].split('</g>')[0];
  let arc=0;
  for (const [,x,y,X,Y] of bob.matchAll(/M([\d.]+) ([\d.]+)L([\d.]+) ([\d.]+)/g))
    arc+=Math.hypot(X-x,Y-y);
  const expected = (2*Math.PI-4*Math.asin(.071/.32))*.32*v.ppu;
  assert.ok(Math.abs(arc-expected)<1);
}
