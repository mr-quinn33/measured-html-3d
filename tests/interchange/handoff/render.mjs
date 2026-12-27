// A small external consumer for this fixture. It needs no authoring source,
// browser or scene builder. The diagnostic light is deliberately separate
// from the pigment maps. Illumination uses a studio approximation.
import {
  generateTangents, splitCorners, transformPoint, worldMatrices,
} from '../../../skills/build-html-3d/scripts/handoff.mjs';
import { png } from '../../../skills/build-html-3d/scripts/export/png.mjs';
import { pixels } from '../../export/views/png.mjs';

const dot = (a,b) => a[0]*b[0] + a[1]*b[1] + a[2]*b[2];
const sub = (a,b) => a.map((x,i) => x-b[i]);
const cross = ([x,y,z],[u,v,w]) => [y*w-z*v,z*u-x*w,x*v-y*u];
const unit = a => {
  const n = Math.hypot(...a);
  if (!n) throw Error('Expected a direction');
  return a.map(x => x/n);
};
const linear = x => x <= 0.04045 ? x/12.92 : ((x+0.055)/1.055)**2.4;
const srgb = x => Math.min(255, Math.round(255*(x <= 0.0031308 ? x*12.92 : 1.055*x**(1/2.4)-0.055)));

function projection(camera, w, h) {
  const { local, perspective, orthographic } = camera;
  const { znear, zfar } = perspective ?? orthographic;
  const sy = perspective ? Math.tan(perspective.yfov/2) : orthographic.ymag;
  const sx = perspective ? sy*perspective.aspectRatio : orthographic.xmag;
  const right = local.slice(0,3), up = local.slice(4,7), back = local.slice(8,11);
  return point => {
    const p = sub(point, local.slice(12,15)), d = -dot(p,back);
    if (d < znear || d > zfar) throw Error('Fixture requires unclipped triangles');
    const q = perspective ? 1/d : 1;
    return [(1+dot(p,right)*q/sx)*w/2, (1-dot(p,up)*q/sy)*h/2, d, q];
  };
}

// Decode each channel according to its declared role. The sample has one
// repeated, nearest-filtered UV set and uses a single packed ORM image.
function maps(material, textures) {
  if (material.alphaMode !== 'OPAQUE' || material.doubleSided)
    throw Error('Fixture requires opaque, single-sided surfaces');
  const slots = material.textures;
  if (!Object.keys(slots).length) return;
  if (!slots.occlusion || slots.occlusion.id !== slots.metallicRoughness?.id)
    throw Error('Fixture requires a packed ORM map');
  const channels = {};
  for (const [key, binding] of Object.entries(slots)) {
    const { id, sampler, scale, texCoord } = binding;
    const image = textures.images[textures.byId[id]];
    const color = key === 'baseColor' || key === 'emissive';
    if (texCoord || scale.some(s => s !== 1) || sampler.magFilter !== 9728 ||
        sampler.minFilter !== 9728 || sampler.wrapS !== 10497 || sampler.wrapT !== 10497 ||
        image?.colorSpace !== (color ? 'srgb' : 'linear') || binding.colorSpace !== image.colorSpace)
      throw Error('Unsupported fixture map ' + key);
    if (key === 'occlusion') continue; // Verified above and sampled with the other ORM channels.
    const { bytes, width, height } = image;
    const rgba = pixels(Buffer.from(bytes), width, height, 4);
    channels[key] = {
      data: Float32Array.from(rgba, (b,i) => color && i%4 !== 3 ? linear(b/255) : b/255),
      index(u,v) {
        const x = Math.floor((u-Math.floor(u))*width), y = Math.floor((v-Math.floor(v))*height);
        return 4*(y*width+x);
      },
    };
  }
  if (!channels.normal || !channels.emissive || !channels.baseColor)
    throw Error('Incomplete reflector bindings');
  return channels;
}

function studio(material, samplers, light, half, ambient) {
  const { baseColor, emissive, normalScale, occlusionStrength } = material;
  return (at, image, offset) => {
    let n = unit([at(4),at(5),at(6)]);
    let { roughness, metallic } = material, occlusion = 1;
    let paint, glow;
    if (samplers) {
      const { normal, metallicRoughness: orm } = samplers;
      const u = at(11), v = at(12);
      paint = samplers.baseColor.index(u,v);
      glow = samplers.emissive.index(u,v);
      const i = orm.index(u,v), b = normal.index(u,v);
      occlusion -= (1-orm.data[i])*occlusionStrength;
      roughness *= orm.data[i+1];
      metallic *= orm.data[i+2];
      const t = unit([at(7),at(8),at(9)]), bitangent = cross(n,t);
      const x = (2*normal.data[b]-1)*normalScale, y = (2*normal.data[b+1]-1)*normalScale*at(10);
      n = unit(n.map((z,k) => (2*normal.data[b+2]-1)*z + x*t[k] + y*bitangent[k]));
    }
    const diffuse = Math.max(0,dot(n,light)), highlight = Math.max(0,dot(n,half))**(8+80*(1-roughness));
    const shade = ambient*occlusion*(0.9+0.5*n[2]) + diffuse*(0.9-0.3*metallic);
    for (let c=0; c<3; c++) {
      const color = baseColor[c]*(samplers ? samplers.baseColor.data[paint+c] : 1);
      const emission = emissive[c]*(samplers ? samplers.emissive.data[glow+c] : 1);
      const gleam = highlight*(1-roughness)*(0.14 + color*metallic);
      image[offset+c] = srgb(color*shade + gleam + emission);
    }
  };
}

// Depth-tested, perspective-correct interpolation at subpixel centres.
function triangle(a,b,c,w,h,depth,image,shade) {
  const bx = b[0]-a[0], by = b[1]-a[1], cx = c[0]-a[0], cy = c[1]-a[1];
  const area = bx*cy-by*cx;
  if (area >= 0) return;
  const x0 = Math.max(0,Math.floor(Math.min(a[0],b[0],c[0])));
  const y0 = Math.max(0,Math.floor(Math.min(a[1],b[1],c[1])));
  const x1 = Math.min(w,Math.ceil(Math.max(a[0],b[0],c[0])));
  const y1 = Math.min(h,Math.ceil(Math.max(a[1],b[1],c[1])));
  for (let y=y0; y<y1; y++) for (let x=x0; x<x1; x++) {
    const dx = x+0.5-a[0], dy = y+0.5-a[1];
    const v = (dx*cy-dy*cx)/area, t = (dy*bx-dx*by)/area, u = 1-v-t;
    if (Math.min(u,v,t) < -1e-10) continue;
    const p = y*w+x, sum = u*a[3]+v*b[3]+t*c[3];
    const at = k => (u*a[3]*a[k]+v*b[3]*b[k]+t*c[3]*c[k])/sum;
    const d = at(2);
    if (d >= depth[p]) continue;
    depth[p] = d;
    shade(at,image,3*p);
  }
}

export function render(asset, textures, inputs, name) {
  const { width, height, samplesPerAxis: s, ambient, background } = inputs;
  if (![width,height,s].every(x => Number.isSafeInteger(x) && x > 0) ||
      !Number.isFinite(ambient) || ambient < 0) throw Error('Invalid fixture render inputs');
  const w = width*s, h = height*s, world = worldMatrices(asset);
  const camera = asset.cameras?.find(c => c.name === name);
  if (!camera) throw Error('Unknown camera ' + name);
  const project = projection(camera,w,h), light = unit(inputs.light);
  const half = unit(light.map((x,i) => x+camera.local[8+i]));
  const depth = new Float64Array(w*h).fill(Infinity), image = Buffer.alloc(w*h*3,Buffer.from(background));
  const shaders = asset.materials.map(m => studio(m,maps(m,textures),light,half,ambient));
  for (const [i,node] of asset.nodes.entries()) {
    if (node.mesh === null) continue;
    const m = world[i], mesh = asset.meshes[node.mesh];
    const direction = v => sub(transformPoint(m,v),m.slice(12,15));
    const axes = [0,4,8].map(k => m.slice(k,k+3));
    if (axes.some((a,j) => Math.abs(dot(a,a)-1) > 1e-8 || Math.abs(dot(a,axes[(j+1)%3])) > 1e-8))
      throw Error('Fixture renderer requires rigid transforms');
    for (const p of mesh.primitives) {
      let part = { ...mesh, primitives: [p] };
      if (asset.materials[node.materials[p.slot]].textures.normal && !p.corners.uv0)
        throw Error('Reflector requires authored UV0');
      if (p.corners.uv0) part = generateTangents(splitCorners(part));
      else if (p.corners.normals) throw Error('Fixture uses vertex normals');
      const { positions, normals, tangents, uv0 } = part;
      const vertices = Array.from({ length: positions.length/3 }, (_,j) => {
        const pos = transformPoint(m,positions.slice(3*j,3*j+3));
        const normal = direction(normals.slice(3*j,3*j+3));
        const vertex = [...project(pos),...normal];
        if (tangents) vertex.push(...direction(tangents.slice(4*j,4*j+3)),
          tangents[4*j+3],uv0[2*j],uv0[2*j+1]);
        return vertex;
      });
      const { indices } = part.primitives[0], shade = shaders[node.materials[p.slot]];
      for (let j=0; j<indices.length; j+=3)
        triangle(vertices[indices[j]],vertices[indices[j+1]],vertices[indices[j+2]],w,h,depth,image,shade);
    }
  }
  const out = Buffer.alloc(width*height*3);
  for (let y=0; y<height; y++) for (let x=0; x<width; x++) for (let c=0; c<3; c++) {
    let sum = 0;
    for (let j=0; j<s; j++) for (let i=0; i<s; i++) sum += image[3*((y*s+j)*w+x*s+i)+c];
    out[(y*width+x)*3+c] = Math.round(sum/(s*s));
  }
  return png(width,height,out);
}
