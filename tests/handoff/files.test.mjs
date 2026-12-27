import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import { join, resolve } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { validateAsset as validateGLB } from '../interchange/reader/index.mjs';

const example = fileURLToPath(new URL('../interchange/handoff/run.mjs', import.meta.url));
test('example verifies after relocation, preserves existing files and rejects changed output', async t => {
  const dir = fs.mkdtempSync(resolve('.html3d-test-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  function run(failure, ...args) {
    const result = spawnSync(process.execPath, [example, ...args], {
      windowsHide: true, cwd: dir, encoding: 'utf8', timeout: 90000,
    });
    assert.equal(result.status, failure ? 1 : 0, result.error?.message || result.stderr);
    if (failure) assert.match(result.stderr, failure);
    return result.stdout;
  }
  const initial = run(null, 'build');
  const out = join(dir, '移交 copy');
  fs.renameSync(join(dir,'build'), out);
  run(/already exists/, out);
  assert.equal(run(null, '--verify', out), initial);
  if (process.env.HTML3D_VALIDATOR) {
    for (const name of ['scene-0.glb','scene-1.glb']) {
      const { issues } = await validateGLB(join(out, name));
      assert.equal(issues.numErrors + issues.numWarnings, 0, JSON.stringify(issues.messages.slice(0,3)));
    }
  }
  const file = join(out,'scene-0.glb');
  fs.copyFileSync(join(out,'scene-1.glb'), file);
  run(/Stale or mixed.*glb/, '--verify', out);
  // Verification compares the received file as data, even if it is executable.
  fs.writeFileSync(join(out,'paddle.js'), "throw Error('Unexpected execution');");
  run(/Example source mismatch/, '--verify', out);
  assert.deepEqual(fs.readdirSync(dir), ['移交 copy']);
});
