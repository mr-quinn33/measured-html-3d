import { tools } from '../source.mjs';
const { M } = tools;
const axes = {
  front: [[1,0,0], [0,0,1], [0,1,0], 0, 0],
  right: [[0,1,0], [0,0,1], [-1,0,0], 90, 0],
  top: [[1,0,0], [0,1,0], [0,0,-1], 0, 90],
  left: [[0,-1,0], [0,0,1], [1,0,0], -90, 0],
  back: [[-1,0,0], [0,0,1], [0,-1,0], 180, 0],
  bottom: [[1,0,0], [0,-1,0], [0,0,1], 0, -90],
};

export function views({ min, max }, {
  width = 800, height = 800, ids = ['front','right','top'], margin = 24
} = {}) {
  if (![width,height].every(n => Number.isInteger(n) && n <= 4096 && n > 2*margin)
      || !Number.isFinite(margin) || margin < 0) throw Error('Invalid dimensions or margin');
  if (!Array.isArray(ids) || !ids.length || new Set(ids).size !== ids.length ||
      ids.some(id => typeof id !== 'string' || !Object.hasOwn(axes,id))) throw Error('Invalid view set');
  M.vec(min);
  M.vec(max);
  const size = M.minus(max,min);
  const distance = Math.hypot(...size);
  if (!(distance > 0 && Number.isFinite(distance*2)) || size.some(n => n < 0))
    throw Error('Invalid bounds');
  const center = min.map((v,i) => v + size[i]/2);
  const ppu = Math.min(...ids.map(id => {
    const [right,up] = axes[id];
    return Math.min((width-2*margin)/Math.abs(M.dot(size,right)),
      (height-2*margin)/Math.abs(M.dot(size,up)));
  }));
  if (!Number.isFinite(ppu) || ppu <= 0) throw Error('Empty projection');
  return ids.map(id => {
    const [right,up,forward] = axes[id];
    const origin = center.map((v,i) => v - forward[i]*distance);
    return { id, width, height, origin, right:[...right], up:[...up], forward:[...forward],
      ppu, near:distance/4, far:distance*2 };
  });
}

export function project(v, point) {
  const q = M.minus(point,v.origin);
  return [v.width/2 + v.ppu*M.dot(q,v.right), v.height/2 - v.ppu*M.dot(q,v.up), M.dot(q,v.forward)];
}

export function unproject(v, [x,y,d]) {
  return v.origin.map((o,i) => o + (v.right[i]*(x-v.width/2) + v.up[i]*(v.height/2-y))/v.ppu
    + v.forward[i]*d);
}

export function camera(v) {
  const [,,,yaw,pitch] = axes[v.id];
  const distance = v.far/2;
  const target = unproject(v,[v.width/2,v.height/2,distance]);
  return M.camera({ yaw,pitch,distance,target,near:v.near,far:v.far,span:v.width/v.ppu },
    v.width,v.height);
}
