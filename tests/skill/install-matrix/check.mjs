import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {copyFileSync, cpSync, mkdirSync, readFileSync, readdirSync, writeFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';

const [, , skill, out, mode, previous] = process.argv;
assert(skill && out && ['node', 'browser'].includes(mode), 'Supply extracted skill, fresh directory and node or browser');
mkdirSync(out);
const root = resolve(out, '工具 kit');
cpSync(skill, root, {recursive:true});
const read = path => readFileSync(path, 'utf8');
const manifest = JSON.parse(read(resolve(root, 'MANIFEST.json')));
for (const [file, hash] of Object.entries(manifest.files))
  assert.equal(createHash('sha256').update(readFileSync(resolve(root, file))).digest('hex'), hash, file);
console.log(process.platform, process.arch, process.version, manifest.version, manifest.sourceRevision);

// Keep optional modules out of the authoring path, even on a developer workstation.
const env = {...process.env, HTML3D_PLAYWRIGHT:resolve(out, 'absent-driver')};
for (const key of ['CHROME_PATH', 'NODE_PATH', 'NODE_OPTIONS']) delete env[key];
const cli = resolve(root, 'scripts/html3d.mjs');
const job = resolve(out, 'empty 项目');
const elsewhere = resolve(out, 'outside');
const solo = resolve(out, '交付');
for (const path of [job, elsewhere, solo]) mkdirSync(path);
function run(cwd, expected, ...args) {
  const result = spawnSync(process.execPath, [cli, ...args], {cwd, env, encoding:'utf8', windowsHide:true, timeout:30000});
  assert.equal(result.status, expected, result.stderr || result.error?.message);
  return result.stdout;
}
assert(JSON.parse(run(job, 0, 'doctor', '--json')).ok);
const probe = JSON.parse(run(job, 1, 'doctor', '--full', '--json'));
assert(probe.checks.some(c => c.code === 'DRIVER' && !c.ok && c.remedy));
assert.deepEqual(readdirSync(job), []);
run(job, 0, 'init', 'scratch.js');
const src = resolve(job, 'signal 灯.js');
writeFileSync(src, `
s.set({title:'Signal', playing:false});
s.rod('mast',[0,0,0],[0,0,4],.1,'#537180');
s.box('flag',[1,0,1],[2,.1,1],'#da4925');
s.action('升起',()=>s.pose('flag',{at:[1,0,3]}));
s.action('Lower',()=>s.pose('flag',{at:[1,0,1]}));
s.view('home','Front',{yaw:18,pitch:12,target:[1,0,2],span:6});
`, {flag:'wx'});
run(elsewhere, 0, 'check', src);
const html = resolve(job, 'scene.html');
run(elsewhere, 0, 'build', src, html);
const moved = resolve(solo, 'renamed 旗.html');
copyFileSync(html, moved);
const report = JSON.parse(run(job, 0, 'audit', moved));
assert(report.templateMatch && !report.reference);
run(elsewhere, 1, 'build', src, html);
assert.equal(read(html), read(moved));
run(elsewhere, 0, 'extract', moved, 'recovered.js');
assert.equal(read(resolve(elsewhere, 'recovered.js')).trim(), read(src).trim());
if (previous) {
  // Trusted historical starter only. Extract as text, never execute.
  const archived = resolve(elsewhere, 'older.html');
  copyFileSync(previous, archived);
  run(job, 0, 'extract', archived, 'old.js');
  assert.equal(read(resolve(job, 'old.js')).trim(), read(resolve(root, 'assets/examples/starter.js')).trim());
  assert.equal(read(archived), read(previous));
  console.log('Earlier starter text recovered, shell unverified');
}
assert.deepEqual(readdirSync(solo), ['renamed 旗.html']);
console.log(report.sha256, 'Node packaging passed, rendering and actions unverified');
if (mode === 'browser') {
  const {chromium} = createRequire(import.meta.url)(process.env.HTML3D_PLAYWRIGHT || 'playwright-core');
  const browser = await chromium.launch({executablePath:process.env.CHROME_PATH});
  try {
    const page = await browser.newPage({offline:true, viewport:{width:390,height:780}});
    const issues = [];
    const url = pathToFileURL(moved).href;
    page.on('request', r => { if (r.url() !== url) issues.push('extra request'); });
    page.on('pageerror', e => issues.push(e.message));
    page.on('console', e => { if (e.type() === 'error') issues.push(e.text()); });
    await page.goto(url);
    await page.waitForFunction(() => window.html3d?.ready);
    for (const [button, z] of [['',1], ['升起',3], ['Lower',1]]) {
      if (button) await page.getByRole('button',{name:button,exact:true}).click();
      assert.equal(await page.evaluate(() => window.html3d.scene.bounds('flag').center[2]), z);
      if (z === 3) await page.screenshot({path:resolve(out, 'raised.png')});
    }
    assert.deepEqual(issues, []);
    console.log('Offline Chromium', browser.version(), 'flag 1 to 3 to 1');
  } finally { await browser.close(); }
}
