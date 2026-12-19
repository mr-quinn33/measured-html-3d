import { project } from './views.mjs';
import { tools } from '../source.mjs';
const { transform, minus, cross, dot } = tools.M;
const crease = Math.cos(Math.PI/6);

// Weld coincident positions on opposite sides of a normal seam. Mark
// silhouettes and creases only after seeing both sides of an edge.
function contours(draw, view, grid) {
  const { data, indices, open } = draw.mesh;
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
  // A face parallel to the ray has no projected area. Its front rim
  // still outlines the object, even on a bevel below the crease angle.
  function facing(n) {
    const cosine = dot(n,view.forward);
    return Math.abs(cosine)<1e-12 ? 0 : Math.sign(cosine);
  }
  function edge(a,b,n) {
    if (a.index>b.index) [a,b]=[b,a];
    const key = a.index*unique.size+b.index;
    const prior = pairs.get(key);
    if (!prior) pairs.set(key,{a:a.q,b:b.q,n,boundary:true});
    else {
      prior.boundary = false;
      if (facing(prior.n)!==facing(n) || dot(prior.n,n) < crease) prior.feature = true;
    }
  }
  for (let i=0; i<indices.length; i+=3) {
    const a = vertices[indices[i]], b = vertices[indices[i+1]], c = vertices[indices[i+2]];
    const n = cross(minus(b.p,a.p),minus(c.p,a.p));
    const length = Math.hypot(...n);
    if (!length) continue;
    for (let j=0; j<3; j++) n[j] /= length;
    if (open || dot(n,view.forward)<0) grid.add(a.q,b.q,c.q);
    edge(a,b,n);
    edge(b,c,n);
    edge(c,a,n);
  }
  return [...pairs.values()].filter(e => e.boundary || e.feature);
}

// In orthographic projection the three barycentric weights, triangle
// depth and edge depth all vary linearly with the edge parameter t.
// Clip t to the triangle, then keep just the interval behind its face.
function occlusion(f, a, b, epsilon) {
  const ax = a[0]-f.x, ay = a[1]-f.y, bx = b[0]-f.x, by = b[1]-f.y;
  const u = ax*f.ux + ay*f.uy, U = bx*f.ux + by*f.uy;
  if (u<0 && U<0) return;
  const v = ax*f.vx + ay*f.vy, V = bx*f.vx + by*f.vy;
  let lo = 0, hi = 1;
  function clip(p,q) {
    if (p<0) {
      if (q<0) return false;
      lo = Math.max(lo, p/(p-q));
    } else if (q<0) hi = Math.min(hi, p/(p-q));
    return hi>lo;
  }
  if (!clip(u,U) || !clip(v,V) || !clip(1-u-v,1-U-V)) return;
  const d = a[2]-f.z-epsilon-u*f.du-v*f.dv;
  const D = b[2]-f.z-epsilon-U*f.du-V*f.dv;
  if (clip(d,D)) return [lo,hi];
}

// Bin projected triangles so small details only test nearby surfaces.
// Use continuous coordinates even when the foreground is thinner than one pixel.
function visibilityGrid(view) {
  const count = 64;
  const bins = Array.from({length:count*count}, () => []);
  const tile = n => Math.max(0, Math.min(count-1, Math.floor(n*count/Math.max(view.width,view.height))));
  function visit(x,y,X,Y,fn) {
    const right = tile(X), bottom = tile(Y);
    for (let j=tile(y); j<=bottom; j++)
      for (let i=tile(x); i<=right; i++) fn(bins[j*count+i]);
  }
  function add([x,y,z], b, c) {
    const dx = b[0]-x, dy = b[1]-y, ex = c[0]-x, ey = c[1]-y;
    const area = dx*ey - dy*ex;
    if (Math.abs(area)<1e-10) return;
    const face = {
      x,y,z, ux:ey/area, uy:-ex/area, vx:-dy/area, vy:dx/area, du:b[2]-z, dv:c[2]-z,
      left:Math.min(x,b[0],c[0]), right:Math.max(x,b[0],c[0]),
      top:Math.min(y,b[1],c[1]), bottom:Math.max(y,b[1],c[1]),
      near:Math.min(z,b[2],c[2]), stamp:0,
    };
    visit(face.left,face.top,face.right,face.bottom,bin => bin.push(face));
  }
  let stamp = 0;
  function hiddenIntervals(a,b) {
    const left=Math.min(a[0],b[0]), right=Math.max(a[0],b[0]);
    const top=Math.min(a[1],b[1]), bottom=Math.max(a[1],b[1]);
    const far=Math.max(a[2],b[2]), epsilon=view.far*1e-9;
    const intervals = [];
    stamp++;
    visit(left,top,right,bottom,bin => {
      for (const f of bin) {
        if (f.stamp===stamp) continue;
        f.stamp = stamp;
        if (far<=f.near+epsilon || right<f.left || left>f.right || bottom<f.top || top>f.bottom) continue;
        const span = occlusion(f,a,b,epsilon);
        if (span) intervals.push(span);
      }
    });
    return intervals.sort((x,y)=>x[0]-y[0]);
  }
  return {add,hiddenIntervals};
}

const fmt = n => Number(n.toFixed(4));
export function lines(snapshot,view,{hidden=false}={}) {
  const { width,height } = view;
  const grid = visibilityGrid(view);
  const shapes = snapshot.draws.map(draw => contours(draw,view,grid));
  const groups = [];
  for (const [index,edges] of shapes.entries()) {
    const solid = [], dashed = [];
    for (const {a,b} of edges) {
      const dx=b[0]-a[0], dy=b[1]-a[1];
      const length = Math.hypot(dx,dy);
      if (length<.0001) continue;
      const xy = t => fmt(a[0]+dx*t)+' '+fmt(a[1]+dy*t);
      function emit(list,lo,hi) {
        if ((hi-lo)*length>=.0001) list.push('M'+xy(lo)+'L'+xy(hi));
      }
      let start=0, end=0;
      for (const [lo,hi] of grid.hiddenIntervals(a,b)) {
        if (lo>end) {
          if (hidden) emit(dashed,start,end);
          emit(solid,end,lo);
          start=lo;
        }
        end=Math.max(end,hi);
        if (end===1) break;
      }
      if (hidden) emit(dashed,start,end);
      emit(solid,end,1);
    }
    if (solid.length || dashed.length) groups.push('<g data-part="'+snapshot.draws[index].id+'">'+
      (dashed.length ? '<path stroke-dasharray="3 3" opacity=".42" d="'+dashed.join('')+'"/>' : '')+
      (solid.length ? '<path d="'+solid.join('')+'"/>' : '')+'</g>');
  }
  return '<svg xmlns="http://www.w3.org/2000/svg" width="'+width+'" height="'+height+
    '" viewBox="0 0 '+width+' '+height+'"><g stroke="#183043" fill="none" stroke-linejoin="round">'+
    groups.join('')+'</g></svg>';
}
