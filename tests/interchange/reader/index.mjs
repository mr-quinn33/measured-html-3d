// Independent reader for trusted outputs in the kit's indexed triangle subset.
// Use alongside Khronos validation. No kit imports.
import { readFileSync, realpathSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { createRequire } from 'node:module';

function check(ok, message) {
  if (!ok) throw Error(message);
}
const uint = n => Number.isSafeInteger(n) && n >= 0;
const near = (a,b) => Math.abs(a-b) <= 1e-6 * Math.max(1, Math.abs(b));
const dot = (a,b) => a.reduce((s,x,i) => s+x*b[i],0);
const diff = (a,b) => a.map((x,i) => x-b[i]);
const cross = ([x,y,z],[a,b,c]) => [y*c-z*b,z*a-x*c,x*b-y*a];
const identity = [1,0,0,0, 0,1,0,0, 0,0,1,0, 0,0,0,1];

function input(file) {
  const dir = typeof file === 'string' && dirname(realpathSync(file));
  const bytes = dir ? readFileSync(file) : Buffer.from(file);
  function resource(uri) {
    check(dir && typeof uri === 'string' && /^[\w.-]+(?:\/[\w.-]+)*$/.test(uri)
      && !uri.split('/').some(x => x.endsWith('.')), 'Invalid relative URI');
    const path = resolve(dir,uri);
    check(realpathSync(path) === path, 'Redirected resource');
    return readFileSync(path);
  }
  return {bytes,resource};
}

export async function validateAsset(file) {
  const {bytes,resource} = input(file);
  const validator = createRequire(import.meta.url)(process.env.HTML3D_VALIDATOR || 'gltf-validator');
  return validator.validateBytes(new Uint8Array(bytes), {
    externalResourceFunction: async uri => new Uint8Array(resource(uri)),
  });
}

function decode(bytes) {
  if (bytes.toString('ascii',0,4) !== 'glTF') return {doc: JSON.parse(bytes.toString())};
  check(bytes.readUInt32LE(4) === 2 && bytes.readUInt32LE(8) === bytes.length, 'Invalid GLB');
  let offset = 12;
  function chunk(type) {
    const size = bytes.readUInt32LE(offset);
    check(bytes.readUInt32LE(offset+4) === type && size%4 === 0, 'Invalid chunk');
    offset += 8 + size;
    check(offset <= bytes.length, 'Truncated chunk');
    return bytes.subarray(offset-size,offset);
  }
  const doc = JSON.parse(chunk(0x4e4f534a).toString());
  const bin = chunk(0x004e4942);
  check(offset === bytes.length, 'Trailing bytes');
  return {doc,bin};
}

function matrix(node) {
  if (node.matrix) {
    check(!node.translation && !node.scale && !node.rotation, 'Mixed node transforms');
    return node.matrix;
  }
  const {translation:t=[0,0,0], rotation:q=[0,0,0,1], scale:s=[1,1,1]} = node;
  check(q.length === 4 && near(dot(q,q),1) && s.length === 3 && t.length === 3, 'Invalid TRS');
  const [x,y,z,w] = q;
  const basis = [
    [1-2*(y*y+z*z),2*(x*y+w*z),2*(x*z-w*y)],
    [2*(x*y-w*z),1-2*(x*x+z*z),2*(y*z+w*x)],
    [2*(x*z+w*y),2*(y*z-w*x),1-2*(x*x+y*y)],
  ];
  return [...basis.flatMap((v,i) => [...v.map(c => c*s[i]),0]),...t,1];
}
export function point(m,[x,y,z]) {
  return [0,1,2].map(i => m[i]*x+m[i+4]*y+m[i+8]*z+m[i+12]);
}
function multiply(a,b) {
  return b.map((_,i) => {
    const j = i%4, k = i-j;
    return a[j]*b[k]+a[j+4]*b[k+1]+a[j+8]*b[k+2]+a[j+12]*b[k+3];
  });
}

function range() {
  return {min:Array(3).fill(Infinity),max:Array(3).fill(-Infinity)};
}
function include({min,max},p) {
  for (let j=0;j<3;j++) {
    min[j] = Math.min(min[j],p[j]);
    max[j] = Math.max(max[j],p[j]);
  }
}

export function readAsset(file, {metresPerUnit} = {}) {
  const {bytes,resource} = input(file);
  const {doc,bin} = decode(bytes);
  check(doc.asset.version === '2.0','Expected glTF 2.0');
  const buffers = doc.buffers.map(({uri,byteLength:n},i) => {
    const data = bin ? bin : resource(uri);
    check(!bin || (!i && uri === undefined), 'External GLB buffer');
    check(uint(n) && n && data.length >= n && data.length-n <= (bin ? 3 : 0), 'Buffer length');
    return data.subarray(0,n);
  });
  const views = doc.bufferViews.map(({buffer,byteOffset:o=0,byteLength:n}) => {
    check(uint(buffer) && uint(o) && uint(n) && o+n <= buffers[buffer]?.length, 'Buffer view');
    return buffers[buffer].subarray(o,o+n);
  });
  const images = (doc.images || []).map(({uri,bufferView}) => {
    check((uri === undefined) !== (bufferView === undefined), 'Image source');
    check(!bin || uri === undefined,'External GLB image');
    let data;
    try { data = uri === undefined ? views[bufferView] : resource(uri); }
    catch { throw Error('Missing or invalid image URI'); }
    check(data?.length && (data.readUInt32BE() === 0x89504e47 || data.readUInt16BE() === 0xffd8),
      'Invalid image bytes');
    return data;
  });
  for (const {source,sampler} of doc.textures || []) {
    check(images[source] && (sampler === undefined || doc.samplers?.[sampler]), 'Texture reference');
  }

  const readers = doc.accessors.map(a => {
    const {bufferView:v,byteOffset:o=0,count:n,componentType:c,type} = a;
    const width = {SCALAR:1,VEC2:2,VEC3:3,VEC4:4}[type];
    const size = {5121:1,5123:2,5125:4,5126:4}[c];
    check(width && size && !a.sparse && !a.normalized && uint(v) && views[v], 'Accessor format');
    const data = views[v], step = doc.bufferViews[v].byteStride ?? width*size;
    check(uint(o) && uint(n) && n && uint(step) && step >= size*width && step%size === 0
      && o%size === 0 && o+step*(n-1)+size*width <= data.length,'Accessor range');
    function value(offset) {
      const x = c === 5126 ? data.readFloatLE(offset) : data.readUIntLE(offset,size);
      check(Number.isFinite(x),'Nonfinite component');
      return x;
    }
    return i => {
      check(uint(i) && i<n,'Accessor index');
      const start = o+i*step;
      if (width === 1) return value(start);
      const out = [];
      for (let j=0;j<width;j++) out.push(value(start+j*size));
      return out;
    };
  });
  const get = (id,i) => readers[id](i);
  const acc = doc.accessors;
  for (const {primitives} of doc.meshes) for (const p of primitives) {
    const {POSITION:P,NORMAL:N,TANGENT:T} = p.attributes;
    const n = acc[P].count, idx = acc[p.indices];
    check((p.mode ?? 4) === 4 && idx.type === 'SCALAR' && idx.componentType !== 5126
      && idx.count%3 === 0,'Expected triangle indices');
    check(p.material === undefined || doc.materials?.[p.material], 'Material index');
    check(acc[P].type === 'VEC3' && acc[N].type === 'VEC3','Expected positions and normals');
    for (const id of Object.values(p.attributes)) check(acc[id].count === n,'Attribute count');
    const box = range();
    for (let i=0;i<n;i++) {
      include(box,get(P,i));
      const normal = get(N,i);
      check(near(Math.hypot(...normal),1),'Nonunit normal');
      if (T !== undefined) {
        const [x,y,z,w] = get(T,i), t = [x,y,z];
        check(near(dot(t,normal),0) && near(Math.hypot(...t),1) && Math.abs(w) === 1,'Tangent basis');
      }
    }
    for (const key of ['min','max']) {
      check(box[key].every((x,j) => near(x,acc[P][key]?.[j])),'Position bounds');
    }
    for (let i=0;i<idx.count;i+=3) {
      const ids = [0,1,2].map(k => get(p.indices,i+k));
      check(ids.every(j => j<n),'Invalid triangle index');
      const [a,b,c] = ids.map(j => get(P,j));
      const face = cross(diff(b,a),diff(c,a));
      check(ids.reduce((s,j) => s+dot(face,get(N,j)),0)>0,'Winding or degenerate triangle');
    }
  }

  const roots = doc.scenes[doc.scene ?? 0].nodes;
  const local = doc.nodes.map(matrix), world = [], instances = [], bounds = range();
  if (metresPerUnit !== undefined) {
    const s = metresPerUnit;
    const basis = [s,0,0,0, 0,0,-s,0, 0,s,0,0, 0,0,0,1];
    check(s > 0 && roots.length === 1 && basis.every((x,i) =>
      Math.abs(local[roots[0]][i]-x) <= 1e-6*(i<12 ? s : 1)),'Unexpected axes or scale');
  }
  function visit(i,parent) {
    const m = local[i], node = doc.nodes[i];
    check(uint(i) && node && !world[i], 'Invalid or repeated node');
    check(m.length === 16 && m.every(Number.isFinite) && !m[3] && !m[7] && !m[11] && m[15] === 1,
      'Invalid local transform');
    world[i] = multiply(parent,m);
    check(world[i].every(Number.isFinite),'Invalid world transform');
    if (node.mesh !== undefined) {
      instances.push(i);
      for (const p of doc.meshes[node.mesh].primitives) {
        for (let j=0;j<acc[p.indices].count;j++) {
          include(bounds,point(world[i],get(p.attributes.POSITION,get(p.indices,j))));
        }
      }
    }
    for (const child of node.children || []) visit(child,world[i]);
  }
  for (const i of roots) visit(i,identity);
  check(instances.length && local.every((_,i) => world[i]),'No instances or unreachable nodes');
  return {doc,images,get,local,world,instances,bounds};
}
