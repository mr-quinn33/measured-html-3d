import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, renameSync, rmSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { resource,digest } from '../../../skills/build-html-3d/scripts/source.mjs';
import { runAsset,bundleAsset } from '../../../skills/build-html-3d/scripts/export/package.mjs';
import { readAsset } from '../../interchange/reader/index.mjs';
import { writeFileSync } from 'node:fs';
import { inflateSync } from 'node:zlib';

test('relocated swatches preserve dark, bright, transparent and masked material data', async t => {
  const dir = mkdtempSync(join(process.cwd(),'.html3d-test-pack-'));
  t.after(() => rmSync(dir,{recursive:true}));
  const src = join(dir,'test.js');
  const source = ['#080808','#ffffff','#663311','#440088'].map((c,i) =>
    "s.box('box"+i+"',["+i+",0,0],[1,1,1],{color:'"+c+"',opacity:"+
    [1,1,0.25,0.75][i]+(i === 3 ? ",alphaMode:'MASK',alphaCutoff:0.75" : '')+"});").join('\n');
  writeFileSync(src,source);
  const out = join(dir,'out'), moved = join(dir,'moved');
  const plan = await runAsset(src,out,{preset:'editable','dry-run':true});
  const result = await runAsset(src,out,{preset:'editable',strict:true});
  assert.deepEqual(plan.files,result.files);
  assert.equal(plan.bytes,result.bytes);
  renameSync(out,moved);
  const {doc,images} = readAsset(join(moved,'scene.gltf'));
  assert.deepEqual(doc.materials.map(m => m.alphaMode),['OPAQUE','OPAQUE','BLEND','MASK']);
  for (const [i,m] of doc.materials.entries()) {
    const png = images[doc.textures[m.pbrMetallicRoughness.baseColorTexture.index].source];
    const row = inflateSync(png.subarray(41,41+png.readUInt32BE(33)));
    assert.equal(row[4],[255,255,64,255][i]);
    if (i === 3) assert.equal(row[4]/255*m.pbrMetallicRoughness.baseColorFactor[3],m.alphaCutoff);
    if (i < 2) assert.equal(row[1],[2,255][i]);
  }
  const manifest = JSON.parse(readFileSync(join(moved,'manifest.json')));
  assert.equal(manifest.input.sha256,digest(source));
  for (const f of manifest.files) assert.equal(digest(readFileSync(join(moved,f.path))),f.sha256);
  assert.deepEqual(manifest.materials.map(m=>m.source.baseColor[3]),[1,1,0.25,0.75]);
  assert.notEqual(manifest.imageIndex['m0-baseColor'],manifest.imageIndex['m1-baseColor']);
  await assert.rejects(runAsset(src,moved),/exists/);
  await assert.rejects(bundleAsset(source.replace('0.25','1.2')),/opacity/);
});

test('strict rejects water, geometry remains independent of the baker', async () => {
  await assert.rejects(bundleAsset(resource('assets/examples/headland.js'),
    {preset:'geometry',strict:true}),/water/);
  const {files} = await bundleAsset(resource('assets/examples/starter.js'),{preset:'geometry'});
  assert.equal(readAsset(files['scene.glb']).doc.images,undefined);
});
