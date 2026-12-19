import { portableMaterial } from '../../scripts/export/material.mjs';

const byte = x => Math.round(Math.min(1, Math.max(0, x)) * 255);
const srgb = x => byte(x <= 0.0031308 ? 12.92*x : 1.055*x**(1/2.4) - 0.055);
const scalar = x => [x, x, x, 255];
const channels = ['baseColor', 'emissive', 'occlusion', 'roughness', 'metallic', 'normal'];

function check(value, min = 0) {
  if (!Number.isFinite(value) || value < min || value > 1) throw Error('Invalid bake channel');
  return value;
}

function vector(value, size, min = 0) {
  if (!Array.isArray(value) || value.length !== size) throw Error('Invalid bake vector');
  return Array.from(value, x => check(x, min));
}

function normalize([x,y,z]) {
  const length = Math.hypot(x,y,z);
  if (!Number.isFinite(length) || length < 1e-10) throw Error('Invalid bake normal');
  return [x/length,y/length,z/length];
}

// Extend a covered pixel by one ring per iteration. Use the same nearest
// source for every channel, including straight alpha and tangent normals.
function dilate(width, height, covered, maps, padding, signal) {
  let frontier = [];
  for (let i = 0; i < covered.length; i++) if (covered[i]) frontier.push(i);
  for (let ring = 0; ring < padding && frontier.length; ring++) {
    signal?.throwIfAborted();
    const next = [];
    for (const i of frontier) {
      const u = i%width, v = Math.floor(i/width);
      for (let y = Math.max(0,v-1); y <= Math.min(height-1,v+1); y++) {
        for (let x = Math.max(0,u-1); x <= Math.min(width-1,u+1); x++) {
          const j = y*width+x;
          if (covered[j]) continue;
          covered[j] = 1;
          next.push(j);
          for (const {rgba} of maps) rgba.copyWithin(4*j,4*i,4*i+4);
        }
      }
    }
    frontier = next;
  }
}

// Trusted synchronous UV samplers return absolute unlit linear properties.
// Returning null marks a point outside a chart. No light or view is supplied.
export function bakeMaterial(material, {
  width = 64, height = width, sample = () => ({}), supersample = 1, time = 0,
  padding = 0, signal, animated = false, viewDependent = false,
} = {}) {
  signal?.throwIfAborted();
  const m = portableMaterial(material);
  if (![width,height,padding,supersample].every(Number.isSafeInteger) ||
      width < 1 || height < 1 || width*height > 4194304 || padding < 0 ||
      supersample < 1 || supersample > 8 || !Number.isFinite(time) || time < 0) {
    throw Error('Invalid bake dimensions, time or sampling budget');
  }
  if (typeof sample !== 'function' || Object.keys(m.textures).length) {
    throw Error('Baking requires a UV sampler and untextured factors');
  }
  const losses = [...m.losses];
  if (viewDependent) {
    losses.push('View-dependent sampler omitted, using uniform material factors');
    sample = () => ({});
  } else if (animated) losses.push('Animated material frozen at ' + time + ' s');

  const maps = {};
  for (const key of [...channels, 'orm']) {
    const colorSpace = key === 'baseColor' || key === 'emissive' ? 'srgb' : 'linear';
    maps[key] = { width, height, rgba: new Uint8Array(width*height*4), colorSpace };
  }
  const covered = new Uint8Array(width*height);
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    signal?.throwIfAborted();
    const sum = Array(13).fill(0);
    let count = 0;
    for (let j = 0; j < supersample; j++) for (let i = 0; i < supersample; i++) {
      const p = sample({ u: (x+(i+0.5)/supersample)/width, v: (y+(j+0.5)/supersample)/height, time });
      signal?.throwIfAborted();
      if (p === null) continue;
      if (!p || typeof p !== 'object' || Array.isArray(p) || p.then ||
          Object.keys(p).some(key => !channels.includes(key))) {
        throw Error('Unsupported bake output, expected synchronous unlit channels');
      }
      const { baseColor = m.baseColor, emissive = m.emissive, normal = [0,0,1],
        occlusion = 1, roughness = m.roughness, metallic = m.metallic } = p;
      const [nx,ny,nz] = vector(normal,3,-1);
      const values = [...vector(baseColor,4), ...vector(emissive,3),
        1 - (1-check(occlusion))*m.occlusionStrength, check(roughness), check(metallic),
        ...normalize([nx*m.normalScale,ny*m.normalScale,nz])];
      values.forEach((value,k) => { sum[k] += value; });
      count++;
    }
    if (!count) continue;
    const index = y*width+x;
    covered[index] = 1;
    const values = sum.map(c => c/count);
    const [o,r,b] = values.slice(7,10).map(byte);
    const offset = index*4;
    maps.baseColor.rgba.set([...values.slice(0,3).map(srgb),byte(values[3])],offset);
    maps.emissive.rgba.set([...values.slice(4,7).map(srgb),255],offset);
    maps.normal.rgba.set([...normalize(values.slice(10)).map(c => byte((c+1)/2)),255],offset);
    maps.orm.rgba.set([o,r,b,255],offset);
    maps.occlusion.rgba.set(scalar(o),offset);
    maps.roughness.rgba.set(scalar(r),offset);
    maps.metallic.rgba.set(scalar(b),offset);
  }
  if (!covered.includes(1)) throw Error('No bake samples covered, increase resolution');
  if (padding) dilate(width,height,covered,Object.values(maps),padding,signal);
  return { ...maps, losses };
}
