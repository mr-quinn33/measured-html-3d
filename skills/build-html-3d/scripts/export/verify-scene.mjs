// Compare trusted static handoff bytes with an independently supplied finished
// asset-v1. No authoring, writer, projection, texture or tangent code is used.
import { readAsset, point, multiply, range, include } from './reader.mjs';

const diff = (a,b) => a.map((x,i) => x-b[i]);
const dot = (a,b) => a.reduce((s,x,i) => s+x*b[i],0);
const unit = v => {
  const length = Math.hypot(...v);
  return v.map(x => x/length);
};
const xyz = (a,i) => a.slice(3*i,3*i+3);
const span = box => diff(box.max,box.min);
const tolerances = Object.freeze({ local:1e-8, pivotMetres:1e-7, vertexMetres:1e-5,
  boundsMetres:1e-5, dimensionsMetres:2e-5, tangent:1e-6, landmarkMetres:1e-6,
  depthMetres:1e-6, pixels:1e-3 });

function check(condition, field) {
  if (!condition) throw Error('Scene GLB mismatch: ' + field);
}

// Compare JSON values by shape and value, independent of key order and realm.
// The container serializes negative zero as zero.
function same(a,b) {
  if (a === b) return true;
  if (!a || !b || typeof a !== 'object' || typeof b !== 'object' ||
      Array.isArray(a) !== Array.isArray(b)) return false;
  const keys = Object.keys(a);
  return keys.length === Object.keys(b).length &&
    keys.every(k => Object.hasOwn(b,k) && same(a[k],b[k]));
}

function materials(asset, textures, {doc,images}) {
  check(doc.materials.length === asset.materials.length,'material count');
  const used = new Set();
  for (const [i,m] of asset.materials.entries()) {
    const actual = doc.materials[i], pbr = actual.pbrMetallicRoughness;
    check(same(pbr.baseColorFactor,m.baseColor) && pbr.roughnessFactor === m.roughness &&
      pbr.metallicFactor === m.metallic && same(actual.emissiveFactor,m.emissive) &&
      actual.doubleSided === m.doubleSided && actual.alphaMode === m.alphaMode &&
      actual.alphaCutoff === (m.alphaMode === 'MASK' ? m.alphaCutoff : undefined) &&
      same(actual.extras?.losses ?? [],m.losses) && !actual.extensions,'material factors ' + i);
    for (const key of ['baseColor','metallicRoughness','occlusion','normal','emissive']) {
      const label = key + ' texture ' + i;
      const target = key === 'baseColor' || key === 'metallicRoughness' ? pbr : actual;
      const info = target[key+'Texture'], binding = m.textures[key];
      if (!binding) {
        check(info === undefined,label);
        continue;
      }
      const pair = doc.textures?.[info?.index], image = textures?.images[textures.byId[binding.id]];
      const space = key === 'baseColor' || key === 'emissive' ? 'srgb' : 'linear';
      check(pair && !pair.extensions && image?.colorSpace === space && binding.colorSpace === space &&
        doc.images[pair.source].name === image.id && doc.images[pair.source].mimeType === 'image/png' &&
        images[pair.source].equals(image.bytes) && same(doc.samplers?.[pair.sampler],binding.sampler),
        label + ' image, color space or sampler');
      used.add(pair.source);
      const scaled = binding.scale.some(x => x !== 1);
      check(info.texCoord === binding.texCoord && (!scaled || doc.extensionsUsed?.includes('KHR_texture_transform')) &&
        same(info.extensions,scaled ? {KHR_texture_transform:{scale:binding.scale}} : undefined) &&
        (key !== 'normal' || info.scale === m.normalScale) &&
        (key !== 'occlusion' || info.strength === m.occlusionStrength),label + ' binding');
    }
  }
  check(used.size === images.length,'unbound images');
}

// Compare the signed +U derivative against the angle-weighted vertex frame.
// The byte reader already checks orthogonality and unit length.
function tangents({indices,corners}, mesh, actual, set, {get}, measure) {
  const uv = corners['uv'+set], frames = new Map();
  for (let i=0; i<indices.length; i+=3) {
    const [a,b,c,d,e,f] = uv.slice(2*i,2*i+6);
    const det = (c-a)*(f-b)-(e-a)*(d-b);
    const p = indices.slice(i,i+3).map(j => xyz(mesh.positions,j));
    const u = diff(p[1],p[0]), v = diff(p[2],p[0]);
    const direction = unit(u.map((x,k) => (x*(f-b)-v[k]*(d-b))/det));
    for (let k=0; k<3; k++) {
      const index = get(actual.indices,i+k);
      const t = get(actual.attributes.TANGENT,index);
      check(t[3] === Math.sign(det),'tangent handedness');
      const x = unit(diff(p[(k+1)%3],p[k])), y = unit(diff(p[(k+2)%3],p[k]));
      const angle = 2*Math.atan2(Math.hypot(...diff(x,y)),Math.hypot(...x.map((v,j) => v+y[j])));
      if (!frames.has(index)) {
        // Project with the original normal. Rounding it to float32 first
        // can rotate a valid frame at a grazing angle.
        const n = corners.normals ? xyz(corners.normals,i+k) : xyz(mesh.normals,indices[i+k]);
        frames.set(index,{normal:unit(n),sum:[0,0,0]});
      }
      const {sum} = frames.get(index);
      for (let j=0; j<3; j++) sum[j] += angle*direction[j];
    }
  }
  for (const [index,{normal,sum}] of frames) {
    const along = dot(sum,normal);
    const projected = sum.map((x,j) => x-normal[j]*along);
    // At a smooth pole +U may cancel. Check the deterministic perpendicular.
    const [x,y,z] = normal, pole = Math.abs(x)<0.8 ? [0,-z,y] : [z,0,-x];
    const expected = Math.hypot(...projected) < 1e-12 ? pole : projected;
    measure('tangent',get(actual.attributes.TANGENT,index).slice(0,3),unit(expected));
  }
}

function primitive(source, mesh, material, actual, data, measure, visit) {
  const {indices,corners} = source, {doc,get} = data;
  check(doc.accessors[actual.indices].count === indices.length && !actual.targets &&
    !actual.extensions,'triangle count or unsupported geometry');
  const normal = material.textures.normal;
  const attrs = {POSITION:3,NORMAL:3};
  if (Object.keys(material.textures).length) check(corners.uv0,'explicit textured UV0');
  if (corners.uv0) attrs.TEXCOORD_0 = 2;
  if (corners.uv1) attrs.TEXCOORD_1 = 2;
  if (normal) attrs.TANGENT = 4;
  check(Object.keys(actual.attributes).length === Object.keys(attrs).length,'attribute count');
  for (const [name,width] of Object.entries(attrs)) {
    const a = doc.accessors[actual.attributes[name]];
    check(a?.type === 'VEC'+width && a.componentType === 5126,name + ' format');
  }
  const owners = new Map();
  for (const [i,index] of indices.entries()) {
    const j = get(actual.indices,i);
    check(!owners.has(j) || owners.get(j) === index,'merged vertex indices');
    owners.set(j,index);
    function exact(attr, values) {
      const sample = get(actual.attributes[attr],j);
      check(values.every((x,k) => Math.fround(x) === sample[k]),attr + ' corner');
      return sample;
    }
    const local = xyz(mesh.positions,index);
    visit(local,exact('POSITION',local));
    exact('NORMAL',corners.normals ? xyz(corners.normals,i) : xyz(mesh.normals,index));
    if (corners.uv0) exact('TEXCOORD_0',corners.uv0.slice(2*i,2*i+2));
    if (corners.uv1) exact('TEXCOORD_1',corners.uv1.slice(2*i,2*i+2));
  }
  if (normal) tangents(source,mesh,actual,normal.texCoord,data,measure);
}

// glTF camera orientation ignores parent scale. Translation and linear lens
// distances are in metres. Source projections use the original author units.
function project(camera, frame, position, width, height) {
  const relative = diff(position,frame.slice(12,15));
  const [x,y,z] = [0,4,8].map(i => dot(relative,unit(frame.slice(i,i+3))));
  const depth = -z, spec = camera[camera.type];
  const sy = spec.ymag ?? depth*Math.tan(spec.yfov/2);
  const sx = spec.xmag ?? sy*spec.aspectRatio;
  return {pixel:[width*(1+x/sx)/2,height*(1-y/sy)/2],depth};
}

export function verifySceneGLB({asset,textures,glb,landmarks=[],width=960,height=640}) {
  check(glb instanceof Uint8Array && Buffer.from(glb.subarray(0,4)).equals(Buffer.from('glTF')),'GLB bytes');
  check([width,height].every(x => Number.isSafeInteger(x) && x>0),'viewport');
  const {nodes,cameras=[],metresPerUnit:s} = asset;
  check(asset.version === 1 && Number.isFinite(s) && s > 0,'asset version or units');
  check(nodes.every((n,i) => Object.hasOwn(asset.idMap,n.id) && asset.idMap[n.id] === i) &&
    Object.keys(asset.idMap).length === nodes.length,'stale asset ID map');
  const data = readAsset(glb,asset);
  const {doc,world,local,bounds,instances,images} = data;
  const errors = Object.fromEntries(Object.keys(tolerances).map(key => [key,0]));
  function measure(key,a,b) {
    const error = Math.max(...diff(a,b).map(Math.abs));
    check(error <= tolerances[key],key + ' error ' + error);
    errors[key] = Math.max(error,errors[key]);
  }
  const metres = ([x,y,z]) => [s*x,s*z,-s*y];
  const expected = range(), frames = [], parents = [], variants = new Map(), geometry = new Map();
  check(doc.scene === 0 && doc.scenes.length === 1 && doc.scenes[0].nodes[0] === 0 &&
    doc.scenes[0].name === asset.name && !doc.animations && !doc.skins,'expected one static scene');
  check(!doc.extensions && !doc.extensionsRequired &&
    (doc.extensionsUsed ?? []).every(k => k === 'KHR_texture_transform'),'unsupported scene extension');
  check(doc.nodes.length === 1+nodes.length+cameras.length &&
    instances.length === nodes.filter(n => n.mesh !== null).length &&
    (doc.cameras?.length ?? 0) === cameras.length,'selected node, instance or camera count');
  const idMap = Object.fromEntries(nodes.map((n,i) => [n.id,i+1]));
  const selectionSets = (asset.selectionSets ?? []).map(set =>
    ({name:set.name,nodes:set.nodes.map(i => i+1)}));
  check(same(doc.extras,{...asset.extras,idMap,selectionSets}),'identity or selection');
  materials(asset,textures,data);
  for (const [i,node] of doc.nodes.entries()) {
    check(!node.extensions && node.skin === undefined && !node.weights,'unsupported node data');
    for (const child of node.children ?? []) parents[child] = i;
  }
  check(doc.nodes[0].mesh === undefined && doc.nodes[0].camera === undefined &&
    doc.nodes[0].scale?.every(value => value === s),'conversion root');
  let triangles = 0;
  for (const [i,n] of nodes.entries()) {
    const j = i+1, actual = doc.nodes[j];
    check(actual.name === n.name && actual.camera === undefined &&
      same(actual.extras,{...n.extras,sourceId:n.id}), 'part ID ' + n.id);
    check(parents[j] === (n.parent === null ? 0 : n.parent+1),'parent of ' + n.id);
    measure('local',local[j],n.local);
    frames.push(n.parent === null ? n.local : multiply(frames[n.parent],n.local));
    measure('pivotMetres',world[j].slice(12,15),metres(frames[i].slice(12,15)));
    if (n.mesh === null) {
      check(actual.mesh === undefined,'unexpected visible draw ' + n.id);
      continue;
    }
    const mesh = asset.meshes[n.mesh], output = doc.meshes[actual.mesh];
    check(output?.primitives.length === mesh.primitives.length,'primitives of ' + n.id);
    const key = [n.mesh,...n.materials].join('/');
    if (!variants.has(key)) variants.set(key,actual.mesh);
    check(variants.get(key) === actual.mesh,'shared instance ' + n.id);
    for (const [p,part] of mesh.primitives.entries()) {
      const target = output.primitives[p], index = n.materials[part.slot];
      check(target.material === index,'material slot ' + n.id);
      const token = n.mesh+'/'+p;
      const {TANGENT,...streams} = target.attributes;
      const refs = [target.indices,streams];
      if (!geometry.has(token)) geometry.set(token,refs);
      check(same(geometry.get(token),refs),'shared geometry ' + n.id);
      primitive(part,mesh,asset.materials[index],target,data,measure,(source,encoded) => {
        const position = metres(point(frames[i],source));
        include(expected,position);
        measure('vertexMetres',point(world[j],encoded),position);
      });
      triangles += part.indices.length/3;
    }
  }
  check(variants.size === doc.meshes.length && new Set(variants.values()).size === variants.size,'mesh variants');
  for (const key of ['min','max']) measure('boundsMetres',bounds[key],expected[key]);
  measure('dimensionsMetres',span(bounds),span(expected));
  const vector = v => Array.isArray(v) && v.length === 3 && v.every(Number.isFinite);
  check(Array.isArray(landmarks),'landmarks');
  const marks = landmarks.map(({id,point:p=[0,0,0],world:reference}) => {
    check(typeof id === 'string' && Object.hasOwn(idMap,id),'unknown landmark ' + id);
    check(vector(p) && (reference === undefined || vector(reference)),'invalid landmark ' + id);
    const j = idMap[id], source = reference ?? point(frames[j-1],p);
    const worldMetres = point(world[j],p);
    measure('landmarkMetres',worldMetres,metres(source));
    return {id,source,worldMetres};
  });
  const views = cameras.map((camera,i) => {
    const {name,type} = camera, j = nodes.length+1+i;
    const result = doc.cameras[i], node = doc.nodes[j];
    check(node.camera === i && node.mesh === undefined && node.name === name && parents[j] === 0 &&
      result.name === name && result.type === type,'camera ' + name);
    measure('local',local[j],camera.local);
    for (const [key,value] of Object.entries(camera[type])) {
      const factor = ['znear','zfar','xmag','ymag'].includes(key) ? s : 1;
      check(result[type][key] === value*factor,'camera ' + name + ' ' + key);
    }
    return {name,type,landmarks:marks.map(({id,source,worldMetres}) => {
      const a = project(camera,camera.local,source,width,height);
      const b = project(result,world[j],worldMetres,width,height);
      measure('pixels',b.pixel,a.pixel);
      measure('depthMetres',[b.depth],[s*a.depth]);
      return {id,pixel:b.pixel,depthMetres:b.depth,worldMetres};
    })};
  });
  const counts = {nodes:nodes.length,instances:instances.length,meshes:doc.meshes.length,
    materials:doc.materials.length,images:images.length,cameras:cameras.length,triangles};
  return {counts,errors,tolerances,bounds,dimensions:span(bounds),views};
}
