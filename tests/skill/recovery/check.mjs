import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {mkdirSync, readFileSync, writeFileSync, readdirSync} from 'node:fs';
import {resolve} from 'node:path';
import {bundle, digest, resource} from '../../../skills/build-html-3d/scripts/source.mjs';

// Run from the project root in a trusted checkout or extracted project.
// node tests/skill/recovery/check.mjs NEW_DIRECTORY [ARCHIVED_STARTER_HTML]
const [, , directory, archive] = process.argv;
assert(directory, 'Choose a fresh output directory');
const cwd = resolve(directory);
mkdirSync(cwd);
const cli = resolve('skills/build-html-3d/scripts/html3d.mjs');
const read = name => readFileSync(resolve(cwd, name), 'utf8');
function run(ok, ...args) {
  const result = spawnSync(process.execPath, [cli, ...args], {cwd, encoding: 'utf8', windowsHide: true});
  assert.equal(result.status, ok ? 0 : 1, result.stderr);
  return ok ? JSON.parse(result.stdout) : result.stderr;
}
const starter = resource('assets/examples/starter.js');
const page = bundle(starter, 'Datum');
function inspect(id, html, matches, source) {
  mkdirSync(resolve(cwd, id));
  const name = id + '/moved.html';
  writeFileSync(resolve(cwd, name), html);
  const report = run(matches, 'audit', name);
  if (matches) {
    assert.equal(report.templateMatch, true);
    assert.equal(report.sceneSha256, digest(source));
  } else {
    assert.match(report, source ? /differs from this toolkit/ : /No recognizable/);
  }
  const dest = id + '.js';
  const extraction = run(Boolean(source), 'extract', name, dest);
  if (source) {
    assert.equal(read(dest), source);
    assert.match(run(false, 'extract', name, dest), /already exists/);
    assert.equal(read(dest), source);
  } else assert.match(extraction, /No recognizable/);
  assert.equal(read(name), html);
  assert.deepEqual(readdirSync(resolve(cwd, id)), ['moved.html']);
  console.log(id, digest(html), matches ? 'matching template' : 'preserve shell', source ? digest(source) : 'no source');
}
inspect('current', page, true, starter);
// Only the reviewed local starter is executed.
run(true, 'build', 'current.js', 'rebuilt.html');
assert.equal(read('rebuilt.html'), page);
inspect('custom', page.replace('</body>', '<aside>Custom meter</aside></body>'), false, starter);
inspect('other', '<!doctype html><title>Independent page</title>', false);
const sentinel = 'throw Error("Unexpected execution")';
inspect('untrusted', bundle(sentinel, 'Read only'), true, sentinel);
assert.notEqual(read('untrusted.js'), starter);
if (archive) inspect('historical', readFileSync(archive, 'utf8'), false, starter);
