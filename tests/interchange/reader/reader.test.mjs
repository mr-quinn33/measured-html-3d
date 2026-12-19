import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, writeFileSync, unlinkSync, rmdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { readAsset, validateAsset } from './index.mjs';
import { resource, load } from '../../../skills/build-html-3d/scripts/source.mjs';
import { glb } from '../../../skills/build-html-3d/scripts/glb.mjs';

const expected = JSON.parse(readFileSync(new URL('./legacy.json',import.meta.url)));
const scene = id => load(resource('assets/examples/'+id+'.js'));
const validate = Boolean(process.env.HTML3D_VALIDATOR);

for (const [name,ref] of Object.entries(expected)) {
  test(name+' legacy GLB, world bounds in metres and pivots',async t => {
    const design = scene(name);
    const data = glb(design);
    const {doc,instances,local,world,bounds} = readAsset(data,ref);
    assert.equal(instances.length,ref.instances);
    assert.equal(doc.meshes.length,ref.meshes);
    assert.equal(new Set(instances.map(i => doc.nodes[i].mesh)).size,ref.meshes);
    for (const key of ['min','max']) {
      bounds[key].forEach((x,j) => assert.ok(Math.abs(x-ref.bounds[key][j]) < 1e-6));
    }
    const s = ref.metresPerUnit;
    for (const i of instances) {
      const part = design.node(doc.nodes[i].name);
      for (let k=0;k<16;k++) assert.ok(Math.abs(part.local[k]-local[i][k]) < 1e-9);
      for (let j=0;j<16;j+=4) {
        const [x,y,z] = part.world.slice(j,j+3);
        [x*s,z*s,-y*s].forEach((v,k) => assert.ok(Math.abs(v-world[i][j+k]) < 1e-8));
      }
    }
    if (validate) {
      const report = await validateAsset(data);
      const {numErrors,numWarnings} = report.issues;
      t.diagnostic(report.validatorVersion+' errors='+numErrors+' warnings='+numWarnings);
      assert.equal(numErrors+numWarnings,0);
    } else t.diagnostic('Optional validator unavailable. Set HTML3D_VALIDATOR to run.');
  });
}

test('editable folder, axis, missing image, winding, accessor and index mutations', async t => {
  const data = glb(scene('starter'));
  const end = 20+data.readUInt32LE(12);
  const doc = JSON.parse(data.toString('utf8',20,end));
  const bin = data.subarray(end+8);
  const dir = mkdtempSync(fileURLToPath(new URL('../../../.html3d-test-reader-',import.meta.url)));
  const file = join(dir,'scene.gltf'), buffer = join(dir,'scene.bin');
  t.after(() => {
    unlinkSync(file);
    unlinkSync(buffer);
    rmdirSync(dir);
  });
  doc.buffers[0].uri = 'scene.bin';
  function save(change) {
    const copy = structuredClone(doc);
    change?.(copy);
    writeFileSync(file,JSON.stringify(copy));
    writeFileSync(buffer,bin);
    return file;
  }
  const read = change => readAsset(save(change),expected.starter);
  assert.deepEqual(read().bounds,readAsset(data).bounds);
  if (validate) assert.equal((await validateAsset(file)).issues.numErrors,0);
  assert.throws(() => read(d => d.nodes[0].rotation = [0,0,0,1]),/axes/);
  assert.throws(() => read(d => d.nodes[0].scale = [7,7,7]),/scale/);
  assert.throws(() => read(d => d.images = [{uri:'missing.png'}]),/Missing or invalid image/);
  if (validate) assert.ok((await validateAsset(file)).issues.numErrors > 0);
  assert.throws(() => read(d => d.accessors[0].count++),/Accessor range/);
  assert.throws(() => read(d => d.accessors[0].min[0]--),/Position bounds/);
  const index = doc.accessors[doc.meshes[0].primitives[0].indices];
  const offset = doc.bufferViews[index.bufferView].byteOffset + (index.byteOffset || 0);
  const a = bin.readUInt32LE(offset), b = bin.readUInt32LE(offset+4);
  bin.writeUInt32LE(b,offset);
  bin.writeUInt32LE(a,offset+4);
  assert.throws(() => read(),/Winding/);
  bin.writeUInt32LE(0xfffffffe,offset);
  assert.throws(() => read(),/Invalid triangle index/);
  if (validate) assert.ok((await validateAsset(file)).issues.numErrors > 0);
});
