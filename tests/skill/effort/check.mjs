import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { performance } from 'node:perf_hooks';

// Trusted deterministic designs only. Both CLI routes execute author code.
const [, , kit, out, ...files] = process.argv;
assert(kit && out && files.length, 'Supply skill folder, new directory and reviewed JS files');
const cli = resolve(kit, 'scripts/html3d.mjs');
const root = resolve(out);
mkdirSync(root);
function run(cwd, ...args) {
  return JSON.parse(execFileSync(process.execPath, [cli, ...args], {cwd, encoding:'utf8'}));
}
const bad = 'bad.js';
writeFileSync(resolve(root, bad), "s.box('test',[0,0,0],[1,1,1],'#ffffff');s.test('fault',()=>s.expect(false,'seeded fault'));");
for (const args of [['check',bad], ['build',bad,'bad.html']]) {
  const result = spawnSync(process.execPath, [cli,...args], {cwd:root,encoding:'utf8'});
  assert.equal(result.status,1);
  assert.match(result.stderr,/seeded fault/);
  assert(!existsSync(resolve(root, 'bad.html')), 'A failing design produced output');
}
for (const [index, file] of files.entries()) {
  const source = readFileSync(file);
  let expected;
  for (let trial = 0; trial < 4; trial++) {
    for (const route of trial % 2 ? ['single','repeat'] : ['repeat','single']) {
      const cwd = resolve(root, [index,trial,route].join('-'));
      mkdirSync(cwd);
      writeFileSync(resolve(cwd,'design.js'),source);
      const start = performance.now();
      if (route === 'repeat') run(cwd,'check','design.js');
      const report = run(cwd,'build','design.js','scene.html');
      const built = performance.now();
      const audit = run(cwd,'audit','scene.html');
      const end = performance.now();
      const bytes = readFileSync(resolve(cwd,'scene.html')).length;
      assert(report.passed.length > 0 && audit.templateMatch && !audit.reference);
      assert.equal(report.output.sha256, audit.sha256);
      const identity = {hash:audit.sha256, tests:report.passed, bytes};
      expected ??= identity;
      assert.deepEqual(identity,expected);
      console.log(JSON.stringify({index,trial,route,...identity,
        buildMs:Math.round(built-start), totalMs:Math.round(end-start)}));
    }
  }
}
