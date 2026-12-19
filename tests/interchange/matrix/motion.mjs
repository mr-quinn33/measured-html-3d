// Evaluate the emitted sampler bytes independently from the clip compiler.
import assert from 'node:assert/strict';
import { load } from '../../../skills/build-html-3d/scripts/source.mjs';

function sample({doc,get},sampler,time,rotation) {
  const {input,output,interpolation} = sampler;
  assert.equal(interpolation,'LINEAR');
  const count = doc.accessors[input].count;
  assert.equal(count,doc.accessors[output].count);
  let i = 1;
  while (i<count && get(input,i)<time) i++;
  const a = get(output,i-1);
  if (i===count || time<=get(input,i-1)) return a;
  const b = get(output,i);
  const t = (time-get(input,i-1))/(get(input,i)-get(input,i-1));
  let l = 1-t, r = t;
  if (rotation) {
    const dot = a.reduce((s,x,j) => s+x*b[j],0);
    const angle = Math.acos(Math.min(1,Math.abs(dot)));
    if (angle>1e-6) {
      l = Math.sin(l*angle)/Math.sin(angle);
      r = Math.sin(r*angle)/Math.sin(angle);
    }
    if (dot<0) r = -r;
  }
  return a.map((x,j) => l*x+r*b[j]);
}

function transform({rotation:[x,y,z,w],translation,scale},p) {
  const [a,b,c] = p.map((v,i) => v*scale[i]);
  const u = 2*(y*c-z*b), v = 2*(z*a-x*c), k = 2*(x*b-y*a);
  return [a+w*u+y*k-z*v,b+w*v+z*u-x*k,c+w*k+x*v-y*u]
    .map((value,i) => value+translation[i]);
}

export function compareMotion(name,source,asset,parents) {
  const {doc} = asset;
  const expected = ['starter','fan','orrery'].includes(name);
  assert.equal(doc.animations?.length ?? 0,expected ? 1 : 0);
  if (!expected) return null;
  const [clip] = doc.animations;
  const {duration,fps} = clip.extras;
  assert.equal(duration,2);
  assert.equal(fps,30);
  const design = load(source), scale = design.config.metresPerUnit ?? 1;
  const targets = new Set(clip.channels.map(c => c.target.node));
  const metrics = {channels:clip.channels.length,fps,duration,keyPivotMetres:0,
    midPivotMetres:0,keyBasis:0,midBasis:0};
  for (const [i,node] of doc.nodes.entries()) {
    if (i && node.mesh !== undefined) targets.add(i);
  }
  for (let frame=0;frame<=120;frame++) {
    const t = frame/60;
    if (t) design.animate(t,0);
    const nodes = doc.nodes.map(node => ({...node}));
    for (const {sampler,target} of clip.channels) {
      nodes[target.node][target.path] = sample(asset,clip.samplers[sampler],t,target.path==='rotation');
    }
    let pivot = 0, basis = 0;
    for (const i of targets) {
      const part = design.node(nodes[i].extras.sourceId);
      let p = [0,0,0];
      for (let j=i;j;j=parents[j]) p = transform(nodes[j],p);
      pivot = Math.max(pivot,scale*Math.hypot(...p.map((v,j) => v-part.world[12+j])));
      for (let j=0;j<3;j++) {
        const unit = [0,0,0];
        unit[j] = 1;
        const vector = transform(nodes[i],unit);
        basis = Math.max(basis,Math.hypot(...vector.map((v,k) =>
          v-nodes[i].translation[k]-part.local[j*4+k])));
      }
    }
    const key = frame%2 ? 'mid' : 'key';
    metrics[key+'PivotMetres'] = Math.max(metrics[key+'PivotMetres'],pivot);
    metrics[key+'Basis'] = Math.max(metrics[key+'Basis'],basis);
  }
  assert.ok(metrics.keyBasis < 2e-5 && metrics.keyPivotMetres < 1e-4 &&
    metrics.midBasis < 6e-4 && metrics.midPivotMetres < 0.001,JSON.stringify(metrics));
  return metrics;
}
