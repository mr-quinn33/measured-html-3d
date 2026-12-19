import assert from 'node:assert/strict';
import { inflateSync } from 'node:zlib';
import { resource } from '../../../skills/build-html-3d/scripts/source.mjs';
import { point } from '../reader/index.mjs';
import { compareMotion } from './motion.mjs';

// Read the exporter's fixed RGBA8, single-IDAT, unfiltered PNG layout.
function pixels(png) {
  assert.equal(png.readUInt16BE(24),0x0806);
  const width = png.readUInt32BE(16), height = png.readUInt32BE(20);
  const bytes = inflateSync(png.subarray(41,-16));
  const stride = 4*width+1;
  assert.equal(bytes.length,stride*height);
  for (let y=0;y<height;y++) assert.equal(bytes[y*stride],0);
  return x => Array.from(bytes.subarray(1+4*x,5+4*x));
}
function encode(value) {
  return Math.round(255*(value<=0.0031308 ? 12.92*value : 1.055*value**(1/2.4)-0.055));
}
function finish(asset,manifest,id,primitive) {
  const entry = manifest.materials.find(m => m.parts.includes(id));
  assert.ok(entry && primitive.material===entry.index,'Dropped or reassigned material');
  const material = asset.doc.materials[primitive.material];
  assert.ok(material,'Dropped material');
  return material;
}
function distances(boxes,points,scale) {
  const [rise,rim] = JSON.parse(resource('assets/examples/fan-dimensions.json'));
  const pin = (points.pivot1[1]+points['pivot-1'][1])/2;
  const deck = boxes['base-shell'].max[1], edge = boxes.edge1;
  const result = {deckToPivot:(pin-deck)/scale,diameter:(edge.max[0]-edge.min[0])/scale};
  assert.ok(Math.abs(result.deckToPivot-(rise.b[2]-rise.a[2]))<1e-5);
  assert.ok(Math.abs(result.diameter-(rim.b[0]-rim.a[0]))<1e-5);
  return result;
}

export function inspect(name,source,pose,asset,manifest) {
  const {doc,get,instances,world,images,bounds} = asset;
  const {idMap,metresPerUnit:s} = manifest;
  assert.equal(s,pose.metresPerUnit);
  assert.deepEqual(idMap,doc.extras.idMap);
  assert.equal(Object.keys(idMap).length,pose.parts.length);
  assert.equal(instances.length,pose.draws.length);
  const parents = [], boxes = {}, points = {}, maps = images.map(pixels);
  const checked = new Set();
  const stats = {instances:instances.length,materials:doc.materials.length,images:images.length,
    triangles:0,maxPosition:0,maxNormal:0,maxPivotMetres:0,maxBoundsMetres:0,maxByte:0,probes:0};
  const {min,max} = pose.bounds;
  for (const [key,v] of [['min',[min[0],min[2],-max[1]]],['max',[max[0],max[2],-min[1]]]]) {
    for (let k=0;k<3;k++)
      stats.maxBoundsMetres = Math.max(stats.maxBoundsMetres,Math.abs(v[k]*s-bounds[key][k]));
  }
  doc.nodes.forEach((node,i) => node.children?.forEach(j => parents[j]=i));
  for (const part of pose.parts) {
    const index = idMap[part.name];
    assert.equal(doc.nodes[index].extras.sourceId,part.name);
    assert.equal(parents[index],part.parent ? idMap[pose.parts[part.parent-1].name] : 0);
    const [x,y,z] = part.pivot;
    const p = points[part.name] = world[index].slice(12,15);
    stats.maxPivotMetres = Math.max(stats.maxPivotMetres,Math.hypot(p[0]-x*s,p[1]-z*s,p[2]+y*s));
  }
  for (const draw of pose.draws) {
    const id = pose.parts[draw.id-1].name, i = idMap[id];
    const [primitive] = doc.meshes[doc.nodes[i].mesh].primitives;
    const {POSITION:P,NORMAL:N,TEXCOORD_0:U,TANGENT:T} = primitive.attributes;
    assert.ok(U!==undefined && T!==undefined);
    assert.equal(doc.accessors[primitive.indices].count,draw.mesh.indices.length);
    const box = boxes[id] = {min:[Infinity,Infinity,Infinity],max:[-Infinity,-Infinity,-Infinity]};
    for (let k=0;k<draw.mesh.indices.length;k++) {
      const j = get(primitive.indices,k), offset = draw.mesh.indices[k]*6;
      const p = get(P,j), n = get(N,j), v = point(world[i],p);
      if (k%3===0) stats.triangles++;
      for (let c=0;c<3;c++) {
        box.min[c] = Math.min(box.min[c],v[c]);
        box.max[c] = Math.max(box.max[c],v[c]);
        stats.maxPosition = Math.max(stats.maxPosition,Math.abs(p[c]-draw.mesh.data[offset+c]));
        stats.maxNormal = Math.max(stats.maxNormal,Math.abs(n[c]-draw.mesh.data[offset+3+c]));
      }
    }
    const mat = finish(asset,manifest,id,primitive);
    if (!checked.size) {
      assert.throws(() => finish(asset,manifest,id,{...primitive,material:undefined}),/Dropped/);
    }
    if (checked.has(primitive.material)) continue;
    checked.add(primitive.material);
    const pbr = mat.pbrMetallicRoughness;
    assert.deepEqual(pbr.baseColorFactor,[1,1,1,1]);
    assert.equal(pbr.metallicFactor,1);
    assert.equal(pbr.roughnessFactor,1);
    function probe(info,expected,x=0) {
      const texture = doc.textures[info.index];
      const actual = maps[texture.source](x);
      stats.probes++;
      expected.forEach((value,k) => stats.maxByte=Math.max(stats.maxByte,Math.abs(actual[k]-value)));
    }
    const rgb = draw.mat.rgb;
    probe(pbr.baseColorTexture,[...rgb.map(x => encode(x**2.2)),255]);
    if (name==='fan' && draw.tag===2) {
      probe(pbr.baseColorTexture,[1,.67,.29].map((c,k) => encode((.55*rgb[k]+.45*c)**2.2)),127);
    }
    probe(pbr.metallicRoughnessTexture,[255,Math.round(255*draw.mat.roughness),Math.round(255*draw.mat.metal),255]);
    probe(mat.occlusionTexture,[255]);
    probe(mat.normalTexture,[128,128,255]);
    if (draw.mat.emit) probe(mat.emissiveTexture,rgb.map(x => encode(Math.min(1,x**2.2*draw.mat.emit))));
  }
  assert.equal(checked.size,doc.materials.length);
  assert.ok(stats.maxByte<=1 && stats.maxBoundsMetres<1e-5 && stats.maxPivotMetres<1e-7 &&
    stats.maxPosition<1e-6 && stats.maxNormal<1e-6,JSON.stringify(stats));
  if (name==='fan') stats.fanCm = distances(boxes,points,s);
  if (name==='headland') assert.match(manifest.losses.join(' '),/water/);
  if (name==='relay') assert.match(manifest.losses.join(' '),/Interaction/);
  stats.motion = compareMotion(name,source,asset,parents);
  return stats;
}
