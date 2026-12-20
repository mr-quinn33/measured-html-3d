// Run against a trusted extracted skill from an unrelated empty directory.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readdirSync, mkdirSync, statSync } from 'node:fs';
import { resolve } from 'node:path';

const [, , root, mode] = process.argv;
assert(root && ['basic', 'browser'].includes(mode), 'Supply skill directory and basic or browser');
assert.deepEqual(readdirSync('.'), [], 'Use a fresh working directory');
const cwd = 'first scene 初次';
mkdirSync(cwd);
const env = { ...process.env };
if (mode === 'basic') {
  delete env.HTML3D_PLAYWRIGHT;
  delete env.CHROME_PATH;
  delete env.NODE_PATH;
}
function run(script, ...args) {
  const result = spawnSync(process.execPath, [resolve(root, 'scripts', script + '.mjs'), ...args],
    { cwd, env, encoding: 'utf8', windowsHide: true, timeout: 90000 });
  console.log(script, ...args, result.status, result.stdout, result.stderr);
  assert.equal(result.status, 0);
}
const cli = (...args) => run('html3d', ...args);
cli('doctor', '--json', ...(mode === 'browser' ? ['--full'] : []));
cli('init', '原件.js');
cli('check', '原件.js');
cli('build', '原件.js', 'first page.html');
cli('audit', 'first page.html');
assert(statSync(resolve(cwd, 'first page.html')).size > 0);
if (mode === 'browser') run('preview', 'first page.html', 'captures');
else console.log('Packaging only. Rendering and interaction unverified.');
