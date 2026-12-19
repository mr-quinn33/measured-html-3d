import { validateAsset } from '../../scripts/export/asset.mjs';
import { inspectUV } from '../../scripts/export/uv.mjs';

const presets = new Map([['draft', 256], ['standard', 1024], ['high', 4096]]);
const sub = (a, b) => a.map((x, i) => x - b[i]);
const norm = a => Math.hypot(...a);

// Conservative triangle charts work on non-manifold inputs. Put the longest
// edge on the bottom to bound the third vertex and preserve metric scale.
function flatten(points) {
  const lengths = points.map((p, j) => norm(sub(points[(j+1)%3], p)));
  const width = Math.max(...lengths);
  const j = lengths.indexOf(width);
  const [a,b,c] = sub(points[(j+1)%3], points[j]).map(x => x / width);
  const [u,v,w] = sub(points[(j+2)%3], points[j]);
  const height = Math.hypot(b*w-c*v, c*u-a*w, a*v-b*u);
  if (!(height > 0 && Number.isFinite(height))) throw Error('Degenerate atlas triangle');
  const uv = [[0,0], [width,0], [Math.min(width, Math.max(0, a*u+b*v+c*w)), height]];
  return { width, height, points: points.map((_, i) => uv[(i+3-j)%3]) };
}

export function packAtlas(input, {
  resolution = 'standard', padding = 2, dilation = 1, density, set = 0,
} = {}) {
  validateAsset(input);
  const size = presets.get(resolution) ?? resolution;
  if (![size, padding, dilation].every(Number.isSafeInteger) || size < 1 || size > 16384 ||
      padding < 0 || dilation < 0 || dilation > padding || ![0, 1].includes(set) ||
      (density !== undefined && (!Number.isFinite(density) || density <= 0))) {
    throw Error('Invalid resolution, padding, dilation, UV set or density');
  }
  const charts = [];
  let seams = 0, area = 0, span = 0;
  for (const [mesh, m] of input.meshes.entries()) {
    const edges = new Map();
    for (const [primitive, p] of m.primitives.entries()) {
      for (let k = 0; k < p.indices.length; k += 3) {
        const ids = p.indices.slice(k, k+3);
        const shape = flatten(ids.map(i => m.positions.slice(3*i, 3*i+3)));
        charts.push({ mesh, primitive, triangle: k/3, slot: p.slot, ...shape });
        area += shape.width * shape.height / 2;
        span = Math.max(span, shape.width);
        for (const [i, a] of ids.entries()) {
          const b = ids[(i+1)%3], key = Math.min(a,b) + '/' + Math.max(a,b);
          if (edges.get(key) === 1) seams++;
          edges.set(key, (edges.get(key) || 0) + 1);
        }
      }
    }
  }
  charts.sort((a,b) => a.slot-b.slot || b.height-a.height || b.width-a.width);
  // Shelf packing in whole pixels, including an independent border per chart.
  function fit(scale) {
    let x = 0, y = 0, row = 0;
    for (const chart of charts) {
      const w = Math.max(1, Math.ceil(chart.width*scale)) + 2*padding;
      const h = Math.max(1, Math.ceil(chart.height*scale)) + 2*padding;
      if (x + w > size) {
        x = 0;
        y += row;
        row = 0;
      }
      if (w > size || y+h > size) return false;
      chart.rect = { x, y, w, h };
      x += w;
      row = Math.max(row, h);
    }
    return true;
  }
  if (density === undefined) {
    let low = 0, high = size/span;
    for (let i = 0; i < 40; i++) {
      const mid = (low + high)/2;
      if (fit(mid)) low = mid;
      else high = mid;
    }
    density = low;
  }
  if (!density || !fit(density)) throw Error('Insufficient atlas resolution for padding or density');
  const asset = structuredClone(input), key = 'uv' + set;
  for (const mesh of asset.meshes) {
    for (const p of mesh.primitives) p.corners = { ...p.corners, [key]: [] };
  }
  for (const chart of charts) {
    const p = asset.meshes[chart.mesh].primitives[chart.primitive];
    const stream = p.corners[key];
    const { x, y } = chart.rect;
    for (const [i, [u,v]] of chart.points.entries()) {
      const offset = 6*chart.triangle + 2*i;
      stream[offset] = (x+padding+u*density)/size;
      stream[offset+1] = (y+padding+v*density)/size;
    }
    delete chart.points;
  }
  for (const m of asset.meshes) {
    const check = inspectUV(m, { set, usage: 'tile', overlap: false });
    if (check.errors.length || check.flipped || check.tiled) {
      throw Error('Insufficient atlas resolution or floating-point precision');
    }
  }
  return { asset, charts, report: {
    resolution: size, padding, dilation, density, set, seams, chartCount: charts.length,
    waste: 1 - area * density**2 / size**2,
    subpixelCharts: charts.filter(c => c.height*density < 1).length,
  } };
}
