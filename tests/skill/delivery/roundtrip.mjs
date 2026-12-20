// Run only with a reviewed, trusted kit file intended to ship without a reference image.
// node roundtrip.mjs SKILL_DIR TRUSTED_HTML NEW_DIRECTORY
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { copyFileSync, mkdirSync, readFileSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';

const [, , root, original, output] = process.argv;
assert(root && original && output, 'Supply the kit folder, trusted HTML and a new directory');
const cli = resolve(root, 'scripts/html3d.mjs');
const cwd = resolve(output);
mkdirSync(cwd);
mkdirSync(resolve(cwd, 'solo'));
const moved = 'solo/renamed page.html';
copyFileSync(original, resolve(cwd, moved));
const run = (...args) => execFileSync(process.execPath, [cli, ...args], { cwd, encoding: 'utf8' });
const report = JSON.parse(run('audit', moved));
assert.equal(report.reference, false, 'Unexpected comparison image');
run('extract', moved, 'recovered.js');
run('check', 'recovered.js');
run('build', 'recovered.js', 'rebuilt.html');
assert.equal(JSON.parse(run('audit', 'rebuilt.html')).sha256, report.sha256);
assert.deepEqual(readdirSync(resolve(cwd, 'solo')), ['renamed page.html']);
assert(readFileSync(resolve(cwd, moved)).equals(readFileSync(original)), 'Original changed');
console.log(report.sha256, 'Source round trip passed. Review the renamed file offline separately.');
