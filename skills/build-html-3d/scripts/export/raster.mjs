// One orthographic sample per pixel for all numeric passes and line visibility.
import { tools } from '../source.mjs';
const { transform, minus, dot, cross } = tools.M;

export function raster(snapshot, view) {
  const { width, height, origin, right, up, forward, ppu } = view;
  const size = width * height;
  const part = new Uint32Array(size), material = new Uint32Array(size);
  const depth = new Float64Array(size), normals = new Float32Array(size * 3);
  for (const { id, material: snapshotMaterial, world, mesh } of snapshot.draws) {
    const { data, indices, open } = mesh;
    // Columns of inverse transpose, omitting the common positive determinant.
    const x = world.slice(0, 3), y = world.slice(4, 7), z = world.slice(8, 11);
    const normal = [...cross(y, z), 0, ...cross(z, x), 0, ...cross(x, y), 0, 0, 0, 0];
    const vertices = [];
    for (let i = 0; i < data.length; i += 6) {
      const p = minus(transform(world, data.slice(i, i + 3)), origin);
      vertices.push([width / 2 + dot(p, right) * ppu - .5,
        height / 2 - dot(p, up) * ppu - .5, dot(p, forward),
        ...transform(normal, data.slice(i + 3, i + 6), 0)]);
    }
    for (let i = 0; i < indices.length; i += 3) {
      const a = vertices[indices[i]], b = vertices[indices[i+1]], c = vertices[indices[i+2]];
      const bx = b[0]-a[0], by = b[1]-a[1], cx = c[0]-a[0], cy = c[1]-a[1];
      const area = bx*cy - by*cx;
      if (area === 0 || (!open && area > 0)) continue;
      const left = Math.max(0, Math.ceil(Math.min(a[0], b[0], c[0])));
      const top = Math.max(0, Math.ceil(Math.min(a[1], b[1], c[1])));
      const endX = Math.min(width-1, Math.max(a[0], b[0], c[0]));
      const endY = Math.min(height-1, Math.max(a[1], b[1], c[1]));
      for (let row = top; row <= endY; row++) for (let col = left; col <= endX; col++) {
        const u = ((col-a[0])*cy - (row-a[1])*cx) / area;
        const v = ((row-a[1])*bx - (col-a[0])*by) / area;
        const w = 1-u-v;
        if (Math.min(u,v,w) < -1e-10) continue;
        const k = row*width + col;
        const d = w*a[2] + u*b[2] + v*c[2];
        if (depth[k] && d > depth[k]) continue;
        depth[k] = d;
        part[k] = id;
        material[k] = snapshotMaterial;
        const nx = w*a[3]+u*b[3]+v*c[3], ny = w*a[4]+u*b[4]+v*c[4], nz = w*a[5]+u*b[5]+v*c[5];
        const scale = (area < 0 ? 1 : -1) / (Math.hypot(nx,ny,nz) || 1);
        normals[k*3] = nx*scale;
        normals[k*3+1] = ny*scale;
        normals[k*3+2] = nz*scale;
      }
    }
  }
  return { part, material, depth, normals };
}
