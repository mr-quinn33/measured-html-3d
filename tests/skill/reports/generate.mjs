import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

// Generate independent diagnostic inputs in a new directory. No external code is loaded.
assert(process.argv[2], 'Supply a new output directory');
const cwd = resolve(process.argv[2]);
mkdirSync(cwd);
const cli = fileURLToPath(new URL('../../../skills/build-html-3d/scripts/html3d.mjs', import.meta.url));
const run = (...args) => {
  const result = spawnSync(process.execPath, [cli, ...args], { cwd, encoding: 'utf8', windowsHide: true });
  assert.ifError(result.error);
  return result;
};
const save = (file, body) => writeFileSync(resolve(cwd, file), body, { flag: 'wx' });
const design = `s.set({title:'Signal arm', playing:false});
s.box('seat',[0,0,.25],[2,2,.5],'#415266');
s.rod('post',[0,0,.5],[0,0,2],.16,'#baa285');
s.group('arm',{at:[0,0,2]},()=>{
  s.box('bar',[1.5,0,0],[3,.2,.2],'#c56122');
  s.sphere('tip',[3,0,0],.23,'#ffcc43');
});
function set(a){ s.pose('arm',{turn:[0,-a,0]}); }
s.view('main','Arm',{yaw:25,pitch:16,target:[1,0,2.5],padding:2.5});
s.test('Vertical reach',()=>{
  set(90);
  const z=s.point('arm',[3,0,0])[2];
  set(0);
  s.expect(Math.abs(z-5)<1e-6,'Expected tip height 5, measured '+z);
});
s.action('Lower',()=>set(0));
`;
save('axis.js', design.replace('[0,-a,0]', '[0,0,-a]') + "s.action('Raise',()=>set(90));\n");
save('control.js', design);
const axis = run('check', 'axis.js');
assert.equal(axis.status, 1);
assert.match(axis.stderr, /Vertical reach.*Expected tip height 5, measured 2/);
const control = run('check', 'control.js');
assert.equal(control.status, 0, control.stderr);
assert.deepEqual(JSON.parse(control.stdout).passed, ['Vertical reach']);
const probe = run('doctor', '--full', '--json', '--browser', 'absent-browser');
assert.equal(probe.status, 1);
const failure = JSON.parse(probe.stdout).checks.find(c => !c.ok);
assert.equal(failure.code, 'BROWSER');
save('observations.txt', [
  'Each file should have Raise and Lower actions. Raise takes the tip from height 2 to 5 directly above the seat.',
  'axis.js check exited 1. ' + axis.stderr.trim(),
  'control.js check passed Vertical reach. The user cannot find Raise.',
  'Full capability probe with browser override absent-browser exited 1. ' + JSON.stringify(failure)
].join('\n') + '\n');
