import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../../', import.meta.url));
const dir = fs.mkdtempSync(path.join(root, '.html3d-test-'));
const skill = 'skills/build-html-3d/';
function mutate(name, from, to) {
  const file = path.join(dir, skill, name);
  const source = fs.readFileSync(file, 'utf8');
  assert.equal(source.split(from).length, 2, 'Review regression mutation for ' + name);
  fs.writeFileSync(file, source.replace(from, to));
}
function reject(args, message) {
  const result = spawnSync(process.execPath, args, {
    cwd: dir,
    encoding: 'utf8',
    timeout: 90000,
    env: { ...process.env, HTML3D_REPORT: '' },
  });
  assert.equal(result.status, 1);
  assert.ok(result.stderr.includes(message), 'Expected failure missing: ' + message);
  console.log('Rejected:', message);
}
try {
  for (const name of [skill, 'tests/browser.mjs', 'examples/relay.html']) {
    const dest = path.join(dir, name);
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.cpSync(path.join(root, name), dest, { recursive: true, dereference: true });
  }
  mutate('scripts/preview.mjs', 'html3d.setClay(false);', '');
  reject([skill + 'scripts/preview.mjs', 'examples/relay.html', 'still'], 'Clay shortcut unavailable');
  // Simulate the detached ghost by sampling distant depths without the contact cutoff.
  mutate('assets/viewer/renderer.js', 'vec2 t=offset*px;', 'vec2 t=offset*px*(abs(x)==2?5.:1.);');
  mutate('assets/viewer/renderer.js', '*bend*contact*', '*bend*');
  reject(['tests/browser.mjs'], 'detached ridge shading');
} finally {
  fs.rmSync(dir, { recursive: true, force: true });
}
