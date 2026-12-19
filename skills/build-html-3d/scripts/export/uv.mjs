// Project source-space triangles. Preserve unsplit geometry until export.
const sub = (a, b) => a.map((x, i) => x - b[i]);
const add = (a, b) => a.map((x, i) => x + b[i]);
const mul = (a, s) => a.map(x => x * s);
const dot = (a, b) => a[0]*b[0] + a[1]*b[1] + a[2]*b[2];
const cross = ([x,y,z], [a,b,c]) => [y*c-z*b, z*a-x*c, x*b-y*a];
function unit(a) {
  const d = Math.hypot(...a);
  if (!(d > 0)) throw Error('Invalid UV path direction');
  return mul(a, 1/d);
}
const det = (a,b,c) => (b[0]-a[0])*(c[1]-a[1]) - (b[1]-a[1])*(c[0]-a[0]);
const point = (p, i) => p.slice(i*3, i*3+3);

function sweep(path) {
  if (!Array.isArray(path) || path.length < 2 ||
      path.some(p => p.length !== 3 || !p.every(Number.isFinite))) throw Error('Invalid UV sweep path');
  const legs = path.slice(1).map((p,i) => sub(p,path[i]));
  const dirs = legs.map(unit);
  let last = dirs[0], length = 0;
  let x = unit(cross(Math.abs(last[2]) < 0.94 ? [0,0,1] : [0,1,0], last));
  const rings = path.map((center,i) => {
    if (i) length += Math.hypot(...legs[i-1]);
    const z = !i ? dirs[0] : !dirs[i] ? dirs[i-1] : unit(add(dirs[i-1], dirs[i]));
    // Match parallel transport in the author's tube generator.
    const b = cross(last,z), h = cross(b,x);
    x = unit(add(add(x,h), mul(cross(b,h), 1/(1+dot(last,z)))));
    last = z;
    return { center, x, y: cross(z,x), length };
  });
  return p => {
    let ring, best = Infinity;
    for (const r of rings) {
      const d = sub(p,r.center), q = dot(d,d);
      if (q < best) { best = q; ring = r; }
    }
    const d = sub(p,ring.center);
    return [dot(d,ring.x), dot(d,ring.y), ring.length/length];
  };
}

function wrap(points, spherical) {
  const uv = points.map(([x,y,z]) => [
    x || y ? Math.atan2(y,x)/(2*Math.PI)+0.5 : null,
    spherical ? Math.atan2(z,Math.hypot(x,y))/Math.PI+0.5 : z
  ]);
  const us = uv.map(p => p[0]).filter(x => x !== null);
  if (Math.max(...us)-Math.min(...us) > 0.5)
    for (const p of uv) if (p[0] !== null && p[0] < 0.5) p[0]++;
  // The pole has no longitude. Interpolate its own triangle's neighbors.
  for (const p of uv) if (p[0] === null)
    p[0] = uv.reduce((s,q) => s+(q[0] ?? 0), 0)/us.length;
  return uv;
}

function projection(mesh, mode, axis, path) {
  const { min, max } = mesh.bounds;
  const size = sub(max,min), center = mul(add(max,min),0.5);
  const channel = (p,i) => (p[i]-min[i])/(size[i] || 1);
  const frame = mode === 'sweep' ? sweep(path) : null;
  const u = (axis+1)%3, v = (axis+2)%3;
  return pts => {
    if (mode === 'cylindrical' || mode === 'spherical' || frame) {
      const spherical = mode === 'spherical';
      const q = pts.map(frame || (p => [p[u]-center[u], p[v]-center[v],
        spherical ? p[axis]-center[axis] : channel(p,axis)]));
      if (spherical || !q.every(p => p[2] === q[0][2])) return wrap(q,spherical);
      // End caps share the same circular chart at each end.
      const radius = frame ? Math.max(...q.map(([x,y]) => Math.hypot(x,y))) : Math.max(size[u],size[v])/2;
      return q.map(([x,y,z]) => [0.5+x*(z ? 1 : -1)/(2*radius),0.5+y/(2*radius)]);
    }
    let a = axis, flip = false;
    if (mode === 'box') {
      const n = cross(sub(pts[1],pts[0]),sub(pts[2],pts[0]));
      const abs = n.map(Math.abs);
      a = abs.indexOf(Math.max(...abs));
      flip = n[a] < 0;
    }
    const x = (a+1)%3, y = (a+2)%3;
    return pts.map(p => [flip ? 1-channel(p,x) : channel(p,x), channel(p,y)]);
  };
}

function keyOf(set) {
  if (set !== 0 && set !== 1) throw Error('Expected UV set 0 or 1');
  return 'uv' + set;
}

function checkStream(p, key) {
  const data = p.corners[key];
  if (!data) return 'absent ' + key;
  if (data.length !== 2*p.indices.length || !data.every(Number.isFinite)) return 'nonfinite or incomplete ' + key;
}

export function projectUV(mesh, { mode = 'box', set = 0, path, axis = 2 } = {}) {
  if (!['box','planar','sweep','authored','cylindrical','spherical'].includes(mode) ||
      ![0,1,2].includes(axis)) throw Error('Invalid UV projection');
  const key = keyOf(set), project = projection(mesh,mode,axis,path);
  const primitives = mesh.primitives.map(p => {
    if (mode === 'authored') {
      const error = checkStream(p,key);
      if (error) throw Error(error);
    }
    const uv = [];
    for (let i=0; i<p.indices.length; i+=3) {
      const tri = mode === 'authored' ? triangle(p.corners[key],i) :
        project(p.indices.slice(i,i+3).map(j => point(mesh.positions,j)));
      if (!tri.every(t => t.every(Number.isFinite))) throw Error('Nonfinite UV triangle ' + i/3);
      if (!det(...tri.map(t => t.map(Math.fround)))) throw Error('Degenerate UV triangle ' + i/3);
      uv.push(...tri[0],...tri[1],...tri[2]);
    }
    return { ...p, corners: { ...p.corners, [key]: uv } };
  });
  return { ...mesh, primitives };
}

function triangle(uv,i) {
  return [0,1,2].map(j => uv.slice(2*(i+j),2*(i+j)+2));
}

// A separating axis along either triangle's edge excludes edge-only contact.
function intersects(a,b) {
  for (const [t,other] of [[a,b],[b,a]]) {
    const sign = Math.sign(det(...t));
    for (let i=0; i<3; i++)
      if (other.every(v => sign*det(t[i],t[(i+1)%3],v) <= 1e-14)) return false;
  }
  return true;
}

export function inspectUV(mesh, { set = 0, usage = 'tile', overlap = true } = {}) {
  if (!['tile','unique'].includes(usage)) throw Error('Invalid UV usage');
  const key = keyOf(set), errors = [], triangles = [];
  let flipped = 0, overlaps = 0, tiled = false;
  for (const p of mesh.primitives) {
    const error = checkStream(p,key);
    if (error) { errors.push(error); continue; }
    for (let i=0; i<p.indices.length; i+=3) {
      const t = triangle(p.corners[key],i);
      const area = det(...t.map(q => q.map(Math.fround)));
      if (!area) { errors.push('degenerate triangle ' + i/3); continue; }
      if (area < 0) flipped++;
      if (t.some(q => q.some(x => x < 0 || x > 1))) tiled = true;
      if (overlap) {
        const x = t.map(q => q[0]), y = t.map(q => q[1]);
        triangles.push({ t, left: Math.min(...x), right: Math.max(...x),
          bottom: Math.min(...y), top: Math.max(...y) });
      }
    }
  }
  triangles.sort((a,b) => a.left-b.left);
  for (const [i,a] of triangles.entries()) {
    for (let j=i+1; j<triangles.length && triangles[j].left<a.right; j++) {
      const b = triangles[j];
      if (a.top>b.bottom && a.bottom<b.top && intersects(a.t,b.t)) overlaps++;
    }
  }
  if (usage === 'unique') {
    if (!overlap) errors.push('overlap check required');
    if (overlaps) errors.push('overlap');
    if (tiled) errors.push('outside UV tile');
  }
  return { errors, flipped, overlaps, tiled };
}

export function splitCorners(mesh) {
  const keys = ['uv0'];
  if (mesh.primitives.some(p => p.corners.uv1)) keys.push('uv1');
  const out = { ...mesh, positions: [], normals: [], uv0: [], primitives: [] };
  if (keys.length === 2) out.uv1 = [];
  const cache = new Map();
  for (const p of mesh.primitives) {
    for (const key of keys) {
      const error = checkStream(p,key);
      if (error) throw Error(error);
    }
    const indices = [];
    for (let i=0; i<p.indices.length; i+=3) {
      const signs = keys.map(k => Math.sign(det(...triangle(p.corners[k],i))));
      if (signs.includes(0)) throw Error('Degenerate UV');
      for (let j=i; j<i+3; j++) {
        const index = p.indices[j];
        const normal = p.corners.normals ? point(p.corners.normals,j) : point(mesh.normals,index);
        const values = keys.map(k => p.corners[k].slice(2*j,2*j+2));
        const id = [index,...normal,...signs,...values].join('/');
        if (!cache.has(id)) {
          cache.set(id,out.positions.length/3);
          out.positions.push(...point(mesh.positions,index));
          out.normals.push(...normal);
          keys.forEach((key,k) => out[key].push(...values[k]));
        }
        indices.push(cache.get(id));
      }
    }
    out.primitives.push({ slot: p.slot, indices, corners: {} });
  }
  return out;
}
