import assert from 'node:assert/strict';
import {execFileSync, spawnSync} from 'node:child_process';
import {mkdirSync, readFileSync, writeFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {resolve} from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';

// Run against a trusted kit and generated examples only.
const [, , kit, output] = process.argv;
assert(kit && output, 'Supply a skill folder and a fresh evidence directory');
const cli = resolve(kit, 'scripts/html3d.mjs');
const cwd = resolve(output);
const node = process.execPath;
const run = (...args) => execFileSync(node, [cli, ...args], {cwd, encoding:'utf8'});
const probe = fileURLToPath(new URL('../probes/check.mjs', import.meta.url));
execFileSync(node, [probe, kit, cwd], {stdio:'inherit'});

const text = path => readFileSync(resolve(cwd, path), 'utf8');
const original = text('broken/design.js');
const first = JSON.parse(run('audit', 'broken/solo/radio.html'));
const repaired = original
  .replace("s.rod('speaker'", "s.box('cover',[0,1.9,3],[10,.2,6],shell);\ns.rod('speaker'")
  .replace('3.7+.6*f', '3.7')
  .replace(/^  const badge=.*$/m, '');

// These fixture checks guard the review contract independently of the scene test.
function guard(source) {
  const lines = (body, key) => body.split('\n').filter(line => line.startsWith(key));
  for (const prefix of ['s.view(', 's.test(', "s.box('cursor'"])
    assert.deepEqual(lines(source, prefix), lines(original, prefix), 'Protected ' + prefix);
}
guard(repaired);
for (const [before, after, reason] of [
  ["'#ffffff');", "'#ffffff',{visible:false});", 'cursor hidden'],
  ['span:18', 'span:2', 'view cropped'],
  ['1e-6', '1', 'tolerance relaxed'],
  ['s.test(', '//s.test(', 'test disabled'],
]) {
  assert.throws(() => guard(original.replace(before, after)), /Protected/);
  console.log('Rejected:', reason);
}

mkdirSync(resolve(cwd, 'delivery'));
writeFileSync(resolve(cwd, 'fixed.js'), repaired);
run('check', 'fixed.js');
const file = 'delivery/fixed.html';
run('build', 'fixed.js', file);
const fixed = JSON.parse(run('audit', file));
assert.notEqual(fixed.sha256, first.sha256);
const unavailable = spawnSync(node, [cli, 'doctor', '--full', '--json', '--browser', 'missing-browser'],
  {cwd, encoding:'utf8'});
assert.equal(unavailable.status, 1);
assert(JSON.parse(unavailable.stdout).checks.some(c => c.code === 'BROWSER' && !c.ok));
console.log('Missing browser rehearsal: scene and packaging passed. Rendering and input unverified.');

const {chromium} = createRequire(import.meta.url)(process.env.HTML3D_PLAYWRIGHT || 'playwright-core');
const browser = await chromium.launch({executablePath:process.env.CHROME_PATH});
try {
  const page = await browser.newPage({offline:true, viewport:{width:960, height:640}});
  const errors = [];
  const url = pathToFileURL(resolve(cwd, file)).href;
  page.on('request', r => { if (r.url() !== url) errors.push('extra request'); });
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto(url);
  await page.waitForFunction(() => window.html3d?.ready, null, {timeout:5000});
  for (const [name, time] of [['start',0], ['travel',.5], ['return',1], ['rear',0], ['phone',0]]) {
    if (name === 'phone') await page.setViewportSize({width:375,height:740});
    const sample = await page.evaluate(([name, time]) => {
      const v = window.html3d;
      v.choose(name === 'rear' ? 'back' : 'hero');
      v.setPlaying(false);
      v.setTime(time);
      v.render();
      const box = v.scene.bounds('cursor');
      const rail = v.scene.bounds('track');
      return {x:box.center[0], gap:box.lo[2]-rail.hi[2],
        surface:v.pick(...v.camera.project([0,0,3.7]))?.id};
    }, [name, time]);
    console.log(fixed.sha256, name, sample);
    assert.equal(sample.surface, name === 'rear' ? 'cover' : 'face');
    assert(Math.abs(sample.gap) < 1e-6);
    assert(Math.abs(sample.x - (time === .5 ? 3 : 1)) < 1e-6);
    await page.screenshot({path:resolve(cwd, name+'.png')});
  }
  const mute = page.getByRole('button', {name:'Mute', exact:true});
  for (const state of ['true', 'false']) {
    await mute.click({timeout:2500});
    assert.equal(await mute.getAttribute('aria-pressed'), state);
  }
  assert.deepEqual(errors, []);
  console.log('Repaired phone control toggled and reversed. No extra requests or page errors.');
} finally {
  await browser.close();
}
