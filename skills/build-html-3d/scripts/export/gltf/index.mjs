import { validateAsset } from '../asset.mjs';
import { decompose } from '../clips.mjs';
import { projectUV, splitCorners } from '../uv.mjs';
import { generateTangents } from '../tangents.mjs';
import { arena } from './binary.mjs';
import { materials } from './materials.mjs';

function geometry(mesh, primitive, bindings, accessor) {
  const { corners } = primitive;
  if (bindings.some(b => b.texCoord === 1) && !corners.uv1) throw Error('Missing required UV1');
  let data = mesh, indices = primitive.indices;
  const result = {};
  if (bindings.length || corners.uv0 || corners.uv1) {
    const projected = projectUV({ ...mesh, primitives:[primitive] },
      { mode:corners.uv0 ? 'authored' : 'box' });
    data = splitCorners(projected);
    indices = data.primitives[0].indices;
    result.TEXCOORD_0 = accessor(data.uv0,'VEC2',34962);
    if (data.uv1) result.TEXCOORD_1 = accessor(data.uv1,'VEC2',34962);
  } else if (corners.normals) {
    // A normal seam can exist without any author UVs.
    const positions = [];
    for (const i of indices) positions.push(...mesh.positions.slice(i*3,i*3+3));
    data = { positions, normals:corners.normals };
    indices = indices.map((_,i) => i);
  }
  result.POSITION = accessor(data.positions,'VEC3',34962,true);
  result.NORMAL = accessor(data.normals,'VEC3',34962);
  const faces = accessor(indices,'SCALAR',34963), frames = new Map();
  return (material, normal) => {
    const attributes = { ...result };
    if (normal) {
      const set = normal.texCoord;
      if (!frames.has(set))
        frames.set(set,accessor(generateTangents(data,{set}).tangents,'VEC4',34962));
      attributes.TANGENT = frames.get(set);
    }
    return { attributes, indices:faces, material };
  };
}

function animation(clip, idMap, accessor) {
  const { name, interpolation, tracks, start, duration, fps, loop, tolerance, losses } = clip;
  if (!name || !['STEP','LINEAR'].includes(interpolation) || !tracks.length) throw Error('Invalid clip');
  const channels = [], samplers = [], targets = new Set();
  for (const { id, path, times, values } of tracks) {
    if (!Object.hasOwn(idMap,id) || !['translation','scale','rotation'].includes(path))
      throw Error('Invalid animation target ' + id);
    const node = idMap[id], key = node+'/'+path;
    if (targets.has(key)) throw Error('Repeated animation target');
    targets.add(key);
    const rotation = path === 'rotation';
    if (!times.length || times.length !== values.length ||
        times.some((t,i) => !Number.isFinite(t) || t < 0 || (i && Math.fround(t) <= Math.fround(times[i-1]))) ||
        values.some(v => v.length !== (rotation ? 4 : 3) ||
          (rotation && Math.abs(Math.hypot(...v)-1) > 1e-5))) throw Error('Invalid animation samples');
    const input = accessor(times,'SCALAR',undefined,true);
    const output = accessor(values.flat(),rotation ? 'VEC4' : 'VEC3');
    const sampler = samplers.push({ input,output,interpolation })-1;
    channels.push({ sampler, target:{ node,path } });
  }
  return { name, channels, samplers, extras:{ start,duration,fps,loop,tolerance,losses } };
}

// Takes an asset v1 snapshot with portable materials. Paths are relative to
// the receiving folder. No filesystem writes or optional adapter imports.
export function writeAsset(asset, { format = 'glb', textures, clips = [] } = {}) {
  validateAsset(asset);
  if (!['glb','gltf'].includes(format)) throw Error('Unknown asset format');
  const packed = format === 'glb', files = {};
  const s = asset.metresPerUnit;
  const idMap = Object.fromEntries(asset.nodes.map((n,i) => [n.id,i+1]));
  const root = { name:'World', rotation:[-Math.SQRT1_2,0,0,Math.SQRT1_2], scale:[s,s,s], children:[] };
  const doc = {
    asset:{version:'2.0',generator:'Measured HTML 3D'}, scene:0,
    scenes:[{name:asset.name,nodes:[0]}], nodes:[root], meshes:[], accessors:[], bufferViews:[],
    extras:{ ...asset.extras, idMap, selectionSets:(asset.selectionSets ?? []).map(set =>
      ({ name:set.name, nodes:set.nodes.map(i => i+1) })) }
  };
  const { accessor, store, finish } = arena(doc);
  const mats = materials(doc,asset.materials,textures,store,files,packed);
  const variants = new Map(), geometryCache = new Map();
  const slots = new Map();
  for (const n of asset.nodes) if (n.mesh !== null) {
    if (!slots.has(n.mesh)) slots.set(n.mesh,n.materials.map(() => new Set()));
    n.materials.forEach((m,i) => slots.get(n.mesh)[i].add(m));
  }
  for (const n of asset.nodes) {
    const out = { name:n.name, extras:{ ...n.extras, sourceId:n.id }, ...decompose(n.local) };
    (doc.nodes[n.parent === null ? 0 : n.parent+1].children ??= []).push(doc.nodes.push(out)-1);
    if (n.mesh === null) continue;
    const key = [n.mesh,...n.materials].join('/');
    if (!variants.has(key)) {
      const mesh = asset.meshes[n.mesh];
      if (!geometryCache.has(n.mesh)) {
        geometryCache.set(n.mesh,mesh.primitives.map(p => {
          const bindings = [...slots.get(n.mesh)[p.slot]].flatMap(i => Object.values(mats[i].textures));
          return geometry(mesh,p,bindings,accessor);
        }));
      }
      const primitives = geometryCache.get(n.mesh).map((bind,i) => {
        const index = n.materials[mesh.primitives[i].slot];
        return bind(index,mats[index].textures.normal);
      });
      variants.set(key,doc.meshes.push({ name:mesh.name, primitives })-1);
    }
    out.mesh = variants.get(key);
  }
  for (const {name,type,local,...projection} of asset.cameras ?? []) {
    const spec = { ...projection[type] };
    for (const k of ['znear','zfar','xmag','ymag']) if (k in spec) spec[k] *= s;
    const camera = (doc.cameras ??= []).push({ name,type,[type]:spec })-1;
    root.children.push(doc.nodes.push({name,camera,...decompose(local)})-1);
  }
  if (clips.length) doc.animations = clips.map(c => animation(c,idMap,accessor));
  finish(files,packed);
  return { files,idMap };
}
