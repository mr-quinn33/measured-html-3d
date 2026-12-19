import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { home, load, bundle, check, resource, tools } from '../../skills/build-html-3d/scripts/source.mjs';
import { glb } from '../../skills/build-html-3d/scripts/glb.mjs';

const cli = (...args) => spawnSync(process.execPath, [path.join(home, 'scripts/html3d.mjs'), ...args],
  { encoding: 'utf8', windowsHide: true });
const help = cli('--help');
assert.equal(help.status, 0);
for (const command of ['init', 'check', 'build', 'extract', 'audit', 'fit', 'glb'])
  assert.ok(help.stdout.includes('html3d.mjs ' + command + ' '), command);
assert.equal(cli('check').status, 1);
assert.equal(cli('check', 'bad.js', '--example', 'fan').status, 1);

const result = {};
for (const file of readdirSync(path.join(home, 'assets/examples')).filter(f => f.endsWith('.js')).sort()) {
  const src = resource('assets/examples/' + file);
  const start = performance.now();
  const s = load(src);
  const report = check(s);
  const html = bundle(src, s.config.title);
  const middle = performance.now();
  const bytes = glb(s);
  const end = performance.now();
  const doc = JSON.parse(bytes.toString('utf8', 20, 20 + bytes.readUInt32LE(12)));
  const visible = s.draws.filter(n => n.shown);
  const probes = [visible[0], visible.at(-1)].map(n => tools.M.transform(n.world, n.mesh.vertices[0]));
  const cameras = {};
  for (const { id, spec } of s.views) {
    const camera = s.camera(id, 1200, 1200 / spec.aspect);
    cameras[id] = probes.map(p => camera.project(p).map(v => +v.toFixed(4)));
  }
  result[file] = {
    visible: visible.length,
    triangles: visible.reduce((sum, n) => sum + n.mesh.faces.length, 0),
    glb: [doc.nodes.length, doc.meshes.length, doc.materials.length, doc.accessors.length],
    cameras,
  };
  const checked = cli('check', path.join(home, 'assets/examples', file));
  assert.equal(checked.status, 0);
  assert.deepEqual(JSON.parse(checked.stdout).views, structuredClone(report.views));
  console.error(file, Buffer.byteLength(html), bytes.length, Math.round(middle - start), Math.round(end - middle));
}

if (process.argv.includes('--print')) {
  console.log('{\n' + Object.entries(result).map(([key, value]) =>
    '  ' + JSON.stringify(key) + ': ' + JSON.stringify(value)).join(',\n') + '\n}');
} else {
  const expected = JSON.parse(readFileSync(new URL('expected.json', import.meta.url)));
  assert.deepEqual(structuredClone(result), expected);
  console.log('Compatibility baseline matched');
}
