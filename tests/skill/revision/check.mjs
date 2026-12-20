// Run from the project with a fresh output directory. Only generated fixture code runs.
import assert from 'node:assert/strict';
import {execFileSync, spawnSync} from 'node:child_process';
import {copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {audit, check, extract, load} from '../../../skills/build-html-3d/scripts/source.mjs';

assert(process.argv[2], 'Supply a new directory');
const folder = resolve(process.argv[2]);
const here = path => fileURLToPath(new URL(path, import.meta.url));
execFileSync(process.execPath, [here('../preservation/check.mjs'), folder]);
const cli = here('../../../skills/build-html-3d/scripts/html3d.mjs');
const read = file => readFileSync(resolve(folder, file), 'utf8');
const save = (file, text) => writeFileSync(resolve(folder, file), text, {flag:'wx'});
const page = name => read(name+'.html');
const earlier = ['original','longer'].map(name => audit(page(name)).sha256);

function revise(before, name, from, to) {
  const source = extract(page(before));
  assert.equal(source.split(from).length, 2);
  save(name+'.js', source.replace(from, to));
  const result = spawnSync(process.execPath, [cli,'build',name+'.js',name+'.html'],
    {cwd:folder, encoding:'utf8', windowsHide:true});
  if (name === 'too-long') {
    assert.equal(result.status, 1);
    assert.match(result.stderr, /Tip hits shelf/);
    assert(!existsSync(resolve(folder,name+'.html')));
    return;
  }
  assert.equal(result.status, 0, result.stderr);
  assert.equal(extract(page(name)).trim(), read(name+'.js').trim());
}

revise('longer','painted',"paint = '#e44728'","paint = '#7756dc'");
revise('painted','limited','lift = 90','lift = 60');
const accepted = audit(page('limited')).sha256;
revise('limited','too-long','reach = 8','reach = 10');
mkdirSync(resolve(folder,'rollback'));
copyFileSync(resolve(folder,'limited.html'),resolve(folder,'rollback','signal.html'));
assert.equal(audit(page('rollback/signal')).sha256, accepted);
assert.deepEqual(['original','longer'].map(name => audit(page(name)).sha256), earlier);

// The built-in test compares the arm with its own pin. Moving both can evade it.
const original = load(extract(page('original')));
function verify(body) {
  const scene = load(body);
  check(scene);
  assert.deepEqual(scene.point('arm'), original.point('arm'), 'Absolute pivot changed');
  assert.deepEqual(scene.bounds('foot'), original.bounds('foot'));
  assert.deepEqual(JSON.stringify(scene.views), JSON.stringify(original.views));
}
for (const name of ['original','longer','painted','limited']) {
  verify(extract(page(name)));
  console.log(name, audit(page(name)).sha256);
}
const drift = extract(page('limited')).replace('at:[0,0,3]', 'at:[.2,0,3]')
  .replace('[0,-1.2,3],[0,1.2,3]', '[.2,-1.2,3],[.2,1.2,3]');
assert.throws(() => verify(drift), /Absolute pivot changed/);
console.log('Rejected shelf collision and co-moving pivot. Restored accepted bytes.');
