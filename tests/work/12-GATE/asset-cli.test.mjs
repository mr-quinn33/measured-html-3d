import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';

const kit = fileURLToPath(new URL('../../../skills/build-html-3d/', import.meta.url));
test('asset CLI plans the real files, preserves an existing folder and explains loss', t => {
  const dir = mkdtempSync(join(process.cwd(), '.html3d-test-asset-'));
  t.after(() => rmSync(dir, {recursive:true}));
  const out = join(dir,'transfer');
  function run(name, ok, ...flags) {
    const args = [join(kit,'scripts/html3d.mjs'), 'asset', join(kit,'assets/examples', name+'.js'),
      out, '--json', ...flags];
    const result = spawnSync(process.execPath,args,{encoding:'utf8', windowsHide:true});
    assert.equal(result.status, ok ? 0 : 1, result.stderr);
    return JSON.parse(ok ? result.stdout : result.stderr);
  }
  for (const flags of [['--preset','unknown'],['--fps','0'],['--duration','Infinity']]) {
    assert.ok(run('starter',false,...flags).error);
    assert.ok(!existsSync(out));
  }
  assert.match(run('headland',false,'--strict').error,/water/i);
  assert.ok(!existsSync(out));
  const flags = ['--preset','editable'];
  const plan = run('starter',true,...flags,'--dry-run');
  assert.ok(plan.dryRun && !existsSync(out));
  const actual = run('starter',true,...flags);
  assert.deepEqual(plan.files,actual.files);
  assert.equal(plan.bytes,actual.bytes);
  const bytes = () => actual.files.reduce((sum,f) => sum + readFileSync(join(out,f)).length,0);
  assert.equal(bytes(),plan.bytes);
  assert.match(run('starter',false,...flags).error,/exists/);
  assert.equal(bytes(),plan.bytes);
});
