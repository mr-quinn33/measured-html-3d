import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, renameSync, writeFileSync, unlinkSync, rmdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { readAsset, validateAsset } from '../../interchange/reader/index.mjs';
import { load, resource } from '../../../skills/build-html-3d/scripts/source.mjs';
import { materialOf, portableMaterial } from '../../../skills/build-html-3d/scripts/export/material.mjs';
import { snapshotAsset } from '../../../skills/build-html-3d/scripts/export/asset.mjs';
import { sampleClip } from '../../../skills/build-html-3d/scripts/export/clips.mjs';
import { writeAsset } from '../../../skills/build-html-3d/scripts/export/gltf/index.mjs';
import { padded } from '../../../skills/build-html-3d/scripts/export/gltf/binary.mjs';
import { packageTextures } from '../../../skills/build-html-3d/exporters/textures/index.mjs';

test('relocated animated textured fan, two containers and independent reader', async t => {
  const source = resource('assets/examples/fan.js'), scene = load(source);
  const maps = { baseColor:{id:'paint',scale:[2,2]}, normal:{id:'normal'},
    metallicRoughness:{id:'orm'}, occlusion:{id:'orm'} };
  const asset = snapshotAsset(scene, { materialOf:n => portableMaterial({...materialOf(n), textures:maps}) });
  const pixel = (...rgb) => ({width:1,height:1,rgba:Uint8Array.from([...rgb,255]),colorSpace:'linear'});
  const textures = packageTextures(asset.materials,{
    paint:{...pixel(220,210,200),colorSpace:'srgb'}, normal:pixel(128,128,255), orm:pixel(180,200,90)
  });
  const clips = [sampleClip(source,{duration:1})];
  const tmp = mkdtempSync(fileURLToPath(new URL('../../../.html3d-test-portable-',import.meta.url)));
  const cleanup = [];
  t.after(() => {
    for (const entry of cleanup) {
      for (const name of entry.names) unlinkSync(join(entry.dir,name));
      if (entry.names.some(name => name.startsWith('textures/'))) rmdirSync(join(entry.dir,'textures'));
      rmdirSync(entry.dir);
    }
    rmdirSync(tmp);
  });
  let baseline;
  for (const format of ['glb','gltf']) {
    const { files,idMap } = writeAsset(asset,{format,textures,clips});
    const src = join(tmp,'source'), dest = join(tmp,'moved-'+format);
    for (const [name,data] of Object.entries(files)) {
      const path = join(src,name);
      mkdirSync(dirname(path),{recursive:true});
      writeFileSync(path,data);
    }
    renameSync(src,dest);
    cleanup.push({dir:dest,names:Object.keys(files)});
    const file = join(dest,'scene.'+format);
    if (process.env.HTML3D_VALIDATOR) {
      const result = await validateAsset(file);
      const { numErrors,numWarnings,messages } = result.issues;
      t.diagnostic([format,result.validatorVersion,numErrors,numWarnings].join(' '));
      assert.equal(numErrors+numWarnings,0,JSON.stringify(messages.slice(0,2)));
    }
    const { doc, get, images, bounds, world } = readAsset(file,asset);
    assert.equal(doc.nodes[idMap.rotor].extras.sourceId,'rotor');
    assert.equal(images.length,3);
    for (const [i,entry] of doc.images.entries())
      assert.deepEqual(images[i],textures.images[textures.byId[entry.name]].bytes);
    for (const view of doc.bufferViews) assert.equal(view.byteOffset%4,0);
    const animation = doc.animations[0];
    const channel = animation.channels.find(c => c.target.node === idMap.rotor && c.target.path === 'rotation');
    const {input,output} = animation.samplers[channel.sampler];
    const track = clips[0].tracks.find(a => a.id==='rotor' && a.path==='rotation');
    track.times.forEach((time,i) => {
      assert.equal(get(input,i),Math.fround(time));
      assert.deepEqual(get(output,i),track.values[i].map(Math.fround));
    });
    const info = {bounds,world,materials:doc.materials,idMap};
    if (baseline) assert.deepEqual(info,baseline);
    baseline = info;
  }
});

test('geometry-only variants share accessors and retain cameras and selection IDs', () => {
  const asset = snapshotAsset(load(`
    s.box('red',[0,0,0],[1,1,1],'#ff0000');
    s.box('blue',[0,0,2],[1,1,1],'#0000ff');
  `),{materialOf});
  asset.metresPerUnit = 0.01;
  asset.selectionSets.push({ name:'pair',nodes:[0,1] });
  asset.cameras.push({name:'front',type:'orthographic',local:asset.nodes[0].local,
    orthographic:{xmag:2,ymag:3,znear:1,zfar:50}});
  const {files} = writeAsset(asset);
  const {doc} = readAsset(files['scene.glb'],asset);
  assert.equal(doc.images,undefined);
  assert.equal(doc.accessors.length,3);
  assert.equal(doc.cameras[0].orthographic.zfar,0.5);
  assert.deepEqual(doc.extras.selectionSets[0].nodes,[1,2]);
  assert.equal(doc.meshes.length,2);
  assert.throws(() => writeAsset(asset,{format:'zip'}),/format/);
  assert.throws(() => padded(0xffffffff),/32-bit/);
  asset.materials[0].textures.normal = {id:'missing'};
  assert.throws(() => writeAsset(asset),/Missing packaged texture/);
});

test('second authored UV drives normal map and preserves sampler', () => {
  const scene = load("s.mesh('face',[[0,0,0],[1,0,0],[0,1,0]],[[0,1,2]],'#ffffff',{open:true})");
  const asset = snapshotAsset(scene,{materialOf});
  const normal = { id:'bump',texCoord:1,sampler:{wrapS:33071} };
  asset.materials[0].textures.normal = normal;
  const textures = packageTextures(asset.materials,{
    bump:{width:1,height:1,rgba:Uint8Array.of(128,128,255,255),colorSpace:'linear'}
  });
  assert.throws(() => writeAsset(asset,{textures}),/UV1/);
  const {corners} = asset.meshes[0].primitives[0];
  corners.uv0 = [0,0,1,0,0,1];
  corners.uv1 = [1,0,0,0,1,1];
  const {files} = writeAsset(asset,{textures});
  const {doc,get} = readAsset(files['scene.glb']);
  const a = doc.meshes[0].primitives[0].attributes;
  assert.equal(doc.samplers[0].wrapS,33071);
  assert.equal(doc.materials[0].normalTexture.texCoord,1);
  assert.deepEqual(get(a.TEXCOORD_1,0),[1,0]);
  assert.equal(get(a.TANGENT,0)[3],-1);
});
