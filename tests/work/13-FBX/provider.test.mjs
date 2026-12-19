import assert from 'node:assert/strict';
import { mkdtemp, mkdir, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import test from 'node:test';
import { convert, probe, runProcess } from '../../../exporters/fbx/provider/index.mjs';

test('probe guidance and invalid input', async () => {
  await assert.rejects(probe({}), /Blender 5.2.6/);
  await assert.rejects(probe({ timeoutMs: -1 }), /timeout/);
});

test('bounded child log, cancellation and timeout', async () => {
  const run = (code, timeout = 3000, signal) =>
    runProcess(process.execPath, ['-e', code], process.cwd(), process.env, timeout, signal);
  assert.equal((await run('console.log("x".repeat(90000))')).length, 8192);
  const wait = 'setTimeout(()=>{}, 30000)';
  await assert.rejects(run(wait, 50), /Timed out/);
  await assert.rejects(run(wait, 5000, AbortSignal.timeout(50)), /Cancelled/);
});

test('failed conversion cannot publish or overwrite', async t => {
  const dir = await mkdtemp(join(process.cwd(), '.provider-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const output = join(dir, '风扇 model');
  const input = join(dir, 'source.glb');
  await writeFile(input, 'invalid');
  const options = { blender: process.execPath, input, output, cache: process.env.HTML3D_CACHE || dir, profile: 'static' };
  await assert.rejects(convert(options), /Blender exited/);
  assert.deepEqual(await readdir(dir), ['source.glb']);
  await mkdir(output);
  const asset = join(output, 'scene.fbx');
  await writeFile(asset, 'original');
  await assert.rejects(convert(options), /Output exists/);
  assert.equal(await readFile(asset, 'utf8'), 'original');
});
