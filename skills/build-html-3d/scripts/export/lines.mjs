import { project } from './views.mjs';
import { tools } from '../source.mjs';
const { transform, minus, cross, dot } = tools.M;

// Weld coincident positions across material-normal seams within one mesh.
function edges(draw, view) {
  const { data, indices } = draw.mesh;
  const unique = new Map(), vertices = [], pairs = new Map();
  for (let i=0; i<data.length; i+=6) {
    const xyz = data.slice(i,i+3);
    const key = xyz.join(',');
    if (!unique.has(key)) {
      const p = transform(draw.world,xyz);
      unique.set(key,{ index:unique.size, p, q:project(view,p) });
    }
    vertices.push(unique.get(key));
  }
  function edge(a,b,n) {
    if (a.index>b.index) [a,b]=[b,a];
    const key = a.index*unique.size+b.index;
    const prior = pairs.get(key);
    if (!prior) pairs.set(key,{a:a.q,b:b.q,n,boundary:true});
    else {
      prior.boundary = false;
      const facing = dot(prior.n,view.forward)*dot(n,view.forward);
      if (facing < 0 || dot(prior.n,n) < Math.cos(Math.PI/6)) prior.feature = true;
    }
  }
  for (let i=0; i<indices.length; i+=3) {
    const a = vertices[indices[i]], b = vertices[indices[i+1]], c = vertices[indices[i+2]];
    const n = cross(minus(b.p,a.p),minus(c.p,a.p));
    const length = Math.hypot(...n);
    if (!length) continue;
    for (let j=0; j<3; j++) n[j] /= length;
    edge(a,b,n);
    edge(b,c,n);
    edge(c,a,n);
  }
  return pairs.values();
}

const fmt = n => Number(n.toFixed(4));
export function lines(snapshot,view,samples,{hidden=false}={}) {
  const { width,height,ppu } = view;
  const groups = [];
  // Sample the nearest pixel on either side of a boundary. At silhouettes
  // the exact edge may fall on an empty pixel or behind the centre sample.
  function visible(x,y,z,id) {
    for (let row=Math.floor(y-.5); row<=Math.ceil(y-.5); row++)
      for (let col=Math.floor(x-.5); col<=Math.ceil(x-.5); col++) {
        if (row<0 || row>=height || col<0 || col>=width) continue;
        const k = row*width+col;
        if (!samples.depth[k] || (samples.part[k]===id && samples.depth[k]>=z-1/ppu)) return true;
      }
    return false;
  }
  for (const draw of snapshot.draws) {
    const solid = [], dashed = [];
    for (const {a,b,boundary,feature} of edges(draw,view)) {
      if (!boundary && !feature) continue;
      const dx=b[0]-a[0], dy=b[1]-a[1], dz=b[2]-a[2];
      const steps = Math.ceil(2*Math.hypot(dx,dy));
      if (!steps) continue;
      const xy = t => fmt(a[0]+dx*t)+' '+fmt(a[1]+dy*t);
      let start = 0, last;
      for (let i=0; i<=steps; i++) {
        const t = (i+.5)/steps;
        const show = i===steps ? null : visible(a[0]+dx*t,a[1]+dy*t,a[2]+dz*t,draw.id);
        if (i && last!==show) {
          if (last || hidden) (last ? solid : dashed).push('M'+xy(start)+'L'+xy(i/steps));
          start = i/steps;
        }
        last = show;
      }
    }
    if (solid.length || dashed.length) groups.push('<g data-part="'+draw.id+'">'+
      (dashed.length ? '<path stroke-dasharray="3 3" opacity=".42" d="'+dashed.join('')+'"/>' : '')+
      (solid.length ? '<path d="'+solid.join('')+'"/>' : '')+'</g>');
  }
  return '<svg xmlns="http://www.w3.org/2000/svg" width="'+width+'" height="'+height+
    '" viewBox="0 0 '+width+' '+height+'"><g stroke="#183043" fill="none" stroke-linejoin="round">'+
    groups.join('')+'</g></svg>';
}
