// Angle-weighted tangent frame for meshes already split at UV and normal seams.
// Consumers reconstruct B = w * cross(N,T). Normal maps use +Y (green up).
const minus = (a,b) => a.map((x,i) => x-b[i]);
const dot = (a,b) => a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const cross = ([x,y,z],[a,b,c]) => [y*c-z*b,z*a-x*c,x*b-y*a];
function unit(v) {
  const length = Math.hypot(...v);
  if (!Number.isFinite(length) || !length) throw Error('Degenerate tangent direction');
  return v.map(x => x/length);
}

export function generateTangents(mesh, { set = 0 } = {}) {
  const { positions, normals, primitives } = mesh, uv = mesh['uv'+set];
  const count = positions.length/3;
  if (![0,1].includes(set) || !Number.isInteger(count) || !count || !primitives.length ||
      normals.length !== 3*count || uv?.length !== 2*count ||
      ![positions,normals,uv].every(a => a.every(Number.isFinite))) throw Error('Invalid tangent streams');
  const sums = new Float64Array(count*3), signs = new Int8Array(count);
  for (const {indices} of primitives) {
    if (!indices.length || indices.length%3) throw Error('Missing triangle');
    for (let i=0; i<indices.length; i+=3) {
      const ids = indices.slice(i,i+3);
      if (!ids.every(j => Number.isInteger(j) && j >= 0 && j < count)) throw Error('Invalid tangent index');
      const points = ids.map(j => positions.slice(j*3,j*3+3));
      const e = minus(points[1],points[0]), f = minus(points[2],points[0]);
      const face = unit(cross(e,f));
      const [a,b,c] = ids.map(j => j*2);
      const du = uv[b]-uv[a], dv = uv[b+1]-uv[a+1];
      const su = uv[c]-uv[a], sv = uv[c+1]-uv[a+1];
      const sign = Math.sign(du*sv-dv*su);
      if (!sign) throw Error('Degenerate texture triangle');
      const tangent = unit(e.map((x,k) => sign*(x*sv-f[k]*dv)));
      let orientation = 0;
      for (let j=0; j<3; j++) {
        const index = ids[j], start = index*3;
        orientation += dot(face,normals.slice(start,start+3));
        if (signs[index] && signs[index] !== sign) throw Error('Split mirrored UV seams first');
        signs[index] = sign;
        const u = minus(points[(j+1)%3],points[j]);
        const v = minus(points[(j+2)%3],points[j]);
        const angle = Math.atan2(Math.hypot(...cross(u,v)),dot(u,v));
        for (let k=0; k<3; k++) sums[start+k] += angle*tangent[k];
      }
      if (!(orientation > 0)) throw Error('Inconsistent triangle winding');
    }
  }
  const tangents = [];
  for (let i=0; i<count; i++) {
    if (!signs[i]) throw Error('Unreferenced tangent vertex');
    const normal = normals.slice(i*3,i*3+3);
    if (Math.abs(Math.hypot(...normal)-1) > 1e-5) throw Error('Nonunit normal');
    const n = unit(normal), t = sums.subarray(i*3,i*3+3), projection = dot(t,n);
    const orthogonal = n.map((x,k) => t[k]-x*projection);
    // At a smooth pole opposing tangents can cancel. Use a stable perpendicular.
    const axis = Math.abs(n[0]) < 0.8 ? [1,0,0] : [0,1,0];
    const result = Math.hypot(...orthogonal) < 1e-12 ? cross(axis,n) : orthogonal;
    tangents.push(...unit(result), signs[i]);
  }
  return { ...mesh, tangents };
}
