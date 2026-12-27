import test from 'node:test';
import assert from 'node:assert/strict';
import { verifySceneGLB } from '../../skills/build-html-3d/scripts/export/verify-scene.mjs';
import { writeAsset } from '../../skills/build-html-3d/scripts/export/gltf/index.mjs';
import { packageTextures } from '../../skills/build-html-3d/exporters/textures/index.mjs';

const local = (x,y,z) => [1,0,0,0, 0,1,0,0, 0,0,1,0, x,y,z,1];
const pixel = (colorSpace,...rgb) => ({width:1,height:1,rgba:Uint8Array.of(...rgb,255),colorSpace});

function fixture() {
  const orm = {id:'orm'};
  const textures = packageTextures([
    {emissive:[0.2,0.7,0.3],normalScale:0.7,occlusionStrength:0.9,textures:{
      baseColor:{id:'blue',scale:[1,2]}, metallicRoughness:orm, occlusion:orm,
      normal:{id:'ridge',sampler:{wrapT:33071}}, emissive:{id:'glow'},
    }},
    {metallic:0.9,roughness:0.2},
  ],{
    blue:pixel('srgb',18,47,90), glow:pixel('srgb',8,230,50),
    orm:pixel('linear',190,59,77), ridge:pixel('linear',128,204,230),
  });
  const quad = {name:'tile',open:true,positions:[0,0,0, 1,0,0, 1,1,0, 0,1,0],
    normals:[0,0,1, 0,0,1, 0,0,1, 0,0,1],bounds:{min:[0,0,0],max:[1,1,0]},
    primitives:[{slot:0,indices:[0,1,2,0,2,3],corners:{uv0:[0,0,1,0,1,1, 0,0,1,1,1,0]}}]};
  const detail = {...quad,name:'bevel',primitives:[
    {slot:0,indices:[0,1,2],corners:{uv0:[0,0,1,0,1,1]}},
    {slot:1,indices:[0,2,3],corners:{}},
  ]};
  const node = (id,mesh,x,materials) =>
    ({id,name:id,mesh,materials,local:local(x,0,0),parent:0,extras:{}});
  // A 90-degree parent maps local +X to world +Y.
  const nodes = [
    {...node('pivot',null,0,[]),parent:null,local:[0,1,0,0, -1,0,0,0, 0,0,1,0, 10,20,30,1]},
    node('left',0,-1,[0]),node('right',0,1,[0]),node('trim',1,2,[0,1]),
  ];
  const cameras = [
    {name:'plan',type:'orthographic',local:local(10,20,50),orthographic:{xmag:6,ymag:4,znear:1,zfar:100}},
    {name:'lens',type:'perspective',local:local(10,20,50),
      perspective:{yfov:Math.PI/2,aspectRatio:1.5,znear:1,zfar:100}},
  ];
  const asset = {version:1,name:'Gauge',metresPerUnit:0.01,extras:{},nodes,cameras,
    meshes:[quad,detail],materials:textures.materials,selectionSets:[{name:'pair',nodes:[1,2]}],
    idMap:Object.fromEntries(nodes.map((n,i)=>[n.id,i]))};
  const glb = writeAsset(asset,{textures}).files['scene.glb'];
  const landmarks = [{id:'trim',point:[1,0,0],world:[10,23,30]}];
  return {asset,textures,glb,landmarks};
}

// Alter valid JSON or accessor bytes independently of the source and writer.
function change(glb,edit) {
  const end = 20+glb.readUInt32LE(12);
  const doc = JSON.parse(glb.toString('utf8',20,end)), tail = Buffer.from(glb.subarray(end));
  function offset(i) {
    return 8+doc.bufferViews[doc.accessors[i].bufferView].byteOffset;
  }
  edit(doc,tail,offset);
  const json = Buffer.from(JSON.stringify(doc)), size = Math.ceil(json.length/4)*4;
  const header = Buffer.alloc(20+size,32);
  glb.copy(header,0,0,20);
  header.writeUInt32LE(size,12);
  header.writeUInt32LE(header.length+tail.length,8);
  json.copy(header,20);
  return Buffer.concat([header,tail]);
}

test('independent readback compares mirrored corners, shared draws, two slots and analytic landmarks', () => {
  const {views,counts,dimensions,errors,tolerances} = verifySceneGLB(fixture());
  assert.deepEqual(counts,{nodes:4,instances:3,meshes:2,materials:2,images:4,cameras:2,triangles:6});
  const near = (a,b) => assert.ok(Math.abs(a-b) < 1e-8);
  const [plan,lens] = views.map(v=>v.landmarks[0]);
  near(plan.pixel[0],480);
  near(plan.pixel[1],80);
  near(lens.pixel[1],272);
  near(lens.depthMetres,0.2);
  near(plan.worldMetres[2],-0.23);
  dimensions.forEach((value,i) => near(value,[0.01,0,0.04][i]));
  for (const [key,error] of Object.entries(errors)) assert.ok(error<=tolerances[key]);
});

test('plain static snapshot needs no textures, landmarks or cameras', () => {
  const {asset} = fixture();
  asset.materials = [asset.materials[1]];
  asset.cameras = [];
  for (const n of asset.nodes) n.materials.fill(0);
  for (const mesh of asset.meshes) for (const p of mesh.primitives) p.corners = {};
  const glb = writeAsset(asset).files['scene.glb'];
  const result = verifySceneGLB({asset,glb});
  assert.equal(result.counts.images,0);
  assert.deepEqual(result.views,[]);
});

test('original corner normals preserve the +U frame at a grazing angle and at a pole', () => {
  const {asset,textures} = fixture();
  const {corners} = asset.meshes[1].primitives[0];
  const n = [1,1.3,0.0001].map(x => x/Math.hypot(1,1.3,0.0001));
  corners.uv0 = [0,0, 1,-1.3, 1,-0.3];
  corners.normals = [...n, ...n, 0,0,1];
  const read = () => verifySceneGLB({asset,textures,glb:writeAsset(asset,{textures}).files['scene.glb']});
  assert.ok(read().errors.tangent < 1e-6);
  corners.uv0 = [0,0, 1,0, 1,1];
  corners.normals = [1,0,0, 0,0,1, 0,0,1];
  assert.ok(read().errors.tangent < 1e-6);
});

test('JSON round trips negative zero and property-like IDs with a second UV set', () => {
  const {asset,textures} = fixture();
  const first = asset.nodes[1];
  first.id = first.name = '__proto__';
  first.extras.tag = -0;
  delete asset.idMap.left;
  asset.idMap = {...asset.idMap,['__proto__']:1};
  asset.extras.reference = [0,-0];
  asset.materials[0].baseColor[1] = -0;
  asset.materials[0].textures.normal.texCoord = 1;
  for (const mesh of asset.meshes) {
    const {corners} = mesh.primitives[0];
    corners.uv1 = corners.uv0.map((x,i) => i%2 ? x : 1-x);
  }
  const glb = writeAsset(asset,{textures}).files['scene.glb'];
  const direct = verifySceneGLB({asset,textures,glb});
  const copy = JSON.parse(JSON.stringify(asset));
  assert.deepEqual(verifySceneGLB({asset:copy,textures,glb}),direct);
  copy.idMap.__proto__ = 2;
  assert.throws(() => verifySceneGLB({asset:copy,textures,glb}),/stale asset ID map/);
});

test('reject a valid export without the detail, or with an unselected extra draw', () => {
  const expected = fixture();
  for (const extra of [false,true]) {
    const asset = structuredClone(expected.asset);
    if (extra) asset.nodes.push({...asset.nodes[1],id:'optional',name:'optional'});
    else asset.nodes.pop();
    asset.idMap = Object.fromEntries(asset.nodes.map((n,i)=>[n.id,i]));
    const glb = writeAsset(asset,{textures:expected.textures}).files['scene.glb'];
    assert.throws(() => verifySceneGLB({...expected,glb}),/selected node/);
  }
});

test('reject double transform, changed hierarchy, units, selection, projection and landmarks', () => {
  const input = fixture();
  function rejects(edit,pattern) {
    const glb = change(input.glb,edit);
    assert.throws(() => verifySceneGLB({...input,glb}),pattern);
  }
  rejects(doc=>doc.nodes[4].translation=[10,22,30],/local/);
  rejects(doc=>doc.scenes.push({nodes:[4]}),/one static scene/);
  rejects(doc=>doc.meshes.push(doc.meshes[1]),/mesh variants/);
  rejects(doc=>doc.nodes[2].extensions={EXT_mesh_gpu_instancing:{}},/unsupported node/);
  rejects(doc=>doc.nodes[0].children.push(doc.nodes[1].children.pop()),/parent of trim/);
  rejects(doc=>doc.nodes[0].scale.fill(0.1),/axes or scale/);
  rejects(doc=>doc.extras.selectionSets[0].nodes.pop(),/selection/);
  rejects(doc=>doc.cameras[0].orthographic.znear*=2,/camera plan znear/);
  rejects(doc=>doc.cameras[1].perspective.yfov/=2,/camera lens yfov/);
  rejects(doc=>doc.meshes[1].primitives[1].material=0,/material slot/);
  rejects(doc=>doc.nodes[3].mesh=doc.meshes.push(doc.meshes[0])-1,/shared instance/);
  input.landmarks[0].world[1]--;
  assert.throws(() => verifySceneGLB(input),/landmarkMetres/);
});

test('detect alternate valid image, sampler, channels, UV and orthonormal tangent directions', () => {
  const input = fixture();
  for (const [edit,pattern] of [
    [d=>d.materials[0].normalTexture.index=d.materials[0].occlusionTexture.index,/normal texture/],
    [d=>d.samplers[0].wrapS=33648,/sampler/],
    [d=>d.materials[0].pbrMetallicRoughness.roughnessFactor=0.22,/material factors/],
    [d=>d.materials[0].normalTexture.scale=1.2,/normal texture/],
    [d=>d.materials[0].occlusionTexture.strength=0,/occlusion texture/],
    [d=>delete d.materials[0].pbrMetallicRoughness.baseColorTexture.extensions,/baseColor texture/],
    [(d,bin)=>bin[8+d.bufferViews[d.images[0].bufferView].byteOffset+42]^=1,/texture/],
    [(d,bin,at,a)=>bin.writeFloatLE(0.5,at(a.TEXCOORD_0)),/TEXCOORD_0 corner/],
    [(d,bin,at,a)=>bin.writeFloatLE(-1,at(a.TANGENT)+12),/tangent handedness/],
    [(d,bin,at,a)=>bin.writeFloatLE(-1,at(a.TANGENT)),/tangent error/],
  ]) {
    const glb = change(input.glb,(doc,bin,at)=>edit(doc,bin,at,doc.meshes[0].primitives[0].attributes));
    assert.throws(() => verifySceneGLB({...input,glb}),pattern);
  }
});
