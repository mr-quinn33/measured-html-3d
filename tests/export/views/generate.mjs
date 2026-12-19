import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import assert from 'node:assert/strict';

const out = resolve(process.argv[2]);
const here = fileURLToPath(new URL('.', import.meta.url));
const skill = resolve(here, '../../../skills/build-html-3d');
const cli = join(skill, 'scripts/html3d.mjs');
for (const name of ['fan', 'headland', 'starter', 'signal', 'relay', 'orrery',
  'wedge', 'rod', 'scaled', 'hinge', 'occluded', 'ruler', 'repeat']) {
  const demo = ['fan', 'headland', 'starter', 'signal', 'relay', 'orrery'].includes(name);
  const input = demo ? join(skill, 'assets/examples', name + '.js') :
    resolve(here, '../../fixtures/measure', (name === 'repeat' ? 'ruler' : name) + '.js');
  const original = readFileSync(input);
  const result = spawnSync(process.execPath, ['--import', new URL('network.mjs', import.meta.url).href,
    cli, 'views', input, join(out, name), '--transparent', '--passes', 'all', '--size',
    demo ? '800x800' : name === 'rod' ? '148x148' : '320x320', '--json'],
    { encoding: 'utf8', windowsHide: true, timeout: 180000 });
  assert.equal(result.status, 0, result.stderr);
  assert.equal(result.stderr.trim(), 'External requests: 0');
  assert.deepEqual(readFileSync(input), original);
  console.log(name, JSON.parse(result.stdout).snapshotId, result.stderr.trim(), 'source unchanged');
}
