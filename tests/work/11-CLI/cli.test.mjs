import { spawnSync } from 'node:child_process';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { join, resolve } from 'node:path';
import test from 'node:test';
import { verify } from '../../../skills/build-html-3d/scripts/export/files.mjs';

const cli = 'skills/build-html-3d/scripts/html3d.mjs';
const fan = 'skills/build-html-3d/assets/examples/fan.js';
const html = 'examples/fan.html';
const invoke = (...args) => spawnSync(process.execPath, [cli, ...args], {
  encoding: 'utf8', windowsHide: true, timeout: 90000,
});
function request(...args) {
  const r = invoke(...args, '--json');
  assert.equal(r.status, 0, r.stderr);
  return JSON.parse(r.stdout);
}
function refuse(pattern, ...args) {
  const r = invoke(...args, '--json');
  assert.equal(r.status, 1);
  assert.equal(r.stdout, '');
  const report = JSON.parse(r.stderr);
  assert.equal(report.ok, false);
  assert.match(report.error, pattern);
}
function workspace(t) {
  const dir = fs.mkdtempSync(resolve('.html3d-test-cli-'));
  t.after(() => {
    for (const name of fs.readdirSync(dir)) {
      const p = join(dir, name);
      if (fs.lstatSync(p).isDirectory()) {
        for (const file of fs.readdirSync(p)) fs.unlinkSync(join(p, file));
        fs.rmdirSync(p);
      } else fs.unlinkSync(p);
    }
    fs.rmdirSync(dir);
  });
  return dir;
}

test('offline diagnostics and audited HTML match source on a dry run', t => {
  assert.equal(request('doctor').ok, true);
  const quiet = invoke('doctor', '--quiet');
  assert.equal(quiet.status, 0);
  assert.equal(quiet.stdout + quiet.stderr, '');
  const out = join(workspace(t), 'plan');
  const a = request('views', fan, out, '--dry-run');
  assert.deepEqual(a, request('views', html, out, '--dry-run'));
  assert.equal(a.files.length, 12);
  assert.equal(a.dryRun, true);
  assert.equal(fs.existsSync(out), false);
});

test('failed requests leave no package', t => {
  const dir = workspace(t), out = join(dir, 'result'), custom = join(dir, 'custom.html');
  fs.writeFileSync(custom, fs.readFileSync(html, 'utf8') + '<!-- changed -->');
  refuse(/differs/, 'maps', custom, out);
  const longTitle = join(dir, 'long.js');
  fs.writeFileSync(longTitle, "s.set({title:'X'.repeat(65)});s.box('a',[0,0,0],[1,1,1],'#123456');");
  refuse(/label/, 'views', longTitle, out, '--dry-run');
  const invalid = join(dir, 'invalid.json');
  fs.writeFileSync(invalid, '[null]');
  refuse(/points/, 'views', longTitle, out, '--pairs', invalid, '--dry-run');
  refuse(/pass/, 'views', fan, out, '--passes', 'color');
  refuse(/Unknown part/, 'maps', fan, out, '--part', 'no-such-part');
  refuse(/BROWSER/, 'views', fan, out, '--browser', join(dir, 'missing'));
  refuse(/omissions/, 'views', fan, out, '--strict');
  const shader = join(dir, 'live.js');
  fs.writeFileSync(shader, "s.set({live:true,seekable:true,surface:'color.r=sin(seconds);'});" +
    "s.box('a',[0,0,0],[2,2,2],'#123456');");
  refuse(/omissions/, 'views', shader, out, '--strict', '--dry-run');
  const sampled = request('views', shader, out, '--time', '0.5', '--dry-run');
  assert.ok(sampled.lossClasses.includes('omission'));
  refuse(/units|mm/, 'maps', fan, out, '--units', 'in');
  refuse(/view/, 'views', fan, out, '--views', 'left,left');
  refuse(/force/, 'maps', fan, out, '--force');
  assert.equal(fs.existsSync(out), false);
});

test('browser-free maps, selected pose and collision protection', async t => {
  const dir = workspace(t), out = join(dir, '图纸');
  const report = request('maps', html, out, '--size', '160x220', '--views', 'left,bottom',
    '--part', 'rotor', '--time', '0.25', '--units', 'cm', '--browser', join(dir, 'missing'));
  assert.equal(report.browserRequired, false);
  const m = await verify(out);
  assert.equal(m.files.length, 12);
  assert.equal(m.snapshotId, report.snapshotId);
  assert.deepEqual(m.pose, { part: 'rotor', time: 0.25 });
  assert.equal(m.settings.units, 'cm');
  assert.equal(m.views[0].height, 220);
  refuse(/exists/, 'maps', fan, out);
  assert.deepEqual(await verify(out), m);
  const one = request('maps', fan, join(dir, 'depth'), '--passes', 'depth', '--views', 'right',
    '--size', '128x128');
  assert.deepEqual(one.files, ['right-mask.png', 'right-depth.f32', 'right-depth-preview.png', 'manifest.json']);
});

test('full fan invocation', { skip: !process.env.HTML3D_CLI_BROWSER }, async t => {
  const dir = workspace(t), out = join(dir, 'complete'), points = join(dir, 'pairs.json');
  fs.writeFileSync(points, JSON.stringify([{ label: 'Span', a: [0,0,1], b: [1,0,1] }]));
  const report = request('views', fan, out, '--passes', 'all', '--pairs', points,
    '--size', '320x320', '--transparent', '--hidden');
  assert.equal(report.files.length, 30);
  const m = await verify(out);
  assert.deepEqual([...m.files.map(f => f.path), 'manifest.json'], report.files);
  assert.match(fs.readFileSync(join(out, 'sheet.svg'), 'utf8'), /Span/);
});
