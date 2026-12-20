// Manual production rehearsal. Only generated fixture designs run in the CLI.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chest, basin, wide, tall, shallow, symmetric } from './fixtures/index.mjs';

const [, , out, large] = process.argv;
assert(out?.trim() && process.argv.length <= 4 && (!large || large === '--large'),
  'Supply a new output directory and optionally --large');
const root = resolve(out);
mkdirSync(root);
const cli = fileURLToPath(new URL('../../../skills/build-html-3d/scripts/html3d.mjs', import.meta.url));
const network = new URL('../../export/views/network.mjs', import.meta.url).href;
const sha = data => createHash('sha256').update(data).digest('hex');
const read = path => readFileSync(join(root,path));
function invoke(args, render = false, success = true) {
  const child = spawnSync(process.execPath, [...(render ? ['--import',network] : []),cli,...args], {
    cwd:root, encoding:'utf8', windowsHide:true, timeout:240000,
  });
  assert.equal(child.status,success ? 0 : 1,child.error?.message || child.stderr);
  if (!success) {
    assert.equal(child.stdout,'');
    return JSON.parse(child.stderr).error;
  }
  assert.equal(child.stderr.trim(), render ? 'External requests: 0' : '');
  return JSON.parse(child.stdout);
}

const doctor = invoke(['doctor','--full','--json']);
assert(doctor.ok);
const summary = {node:process.version, browser:doctor.checks.find(c=>c.code==='BROWSER').version, exports:[]};
for (const [name,src] of Object.entries({chest,basin,wide,tall,shallow,symmetric}))
  writeFileSync(join(root,name+'.js'),src,{flag:'wx'});

function capture(input, name, flags) {
  const args = ['views',input,name,'--preset','turnaround',...flags,'--json'];
  const source = sha(read(input));
  const dry = invoke([...args,'--dry-run']);
  assert(!existsSync(join(root,name)));
  const start = performance.now();
  const result = invoke(args,true);
  const elapsedMs = Math.round(performance.now() - start);
  assert.equal(sha(read(input)),source);
  for (const key of ['snapshotId','pose','frame','cameras','companions','files','sourceId'])
    assert.deepEqual(result[key],dry[key]);
  const manifest = JSON.parse(read(name+'/manifest.json'));
  assert.equal(manifest.packageId,result.packageId);
  assert.equal(manifest.snapshotId,result.snapshotId);
  assert.deepEqual(readdirSync(join(root,name)).sort(), [...dry.files].sort());
  assert.equal(invoke(['verify-export',name,'--expect-snapshot',dry.snapshotId,'--json']).packageId,
    manifest.packageId);
  const bytes = dry.files.reduce((sum,path)=>sum+statSync(join(root,name,path)).size,0);
  const metric = {name,size:manifest.settings.width,elapsedMs,bytes,files:dry.files.length,
    packageId:manifest.packageId,snapshotId:manifest.snapshotId};
  summary.exports.push(metric);
  writeFileSync(join(root,'timings.json'),JSON.stringify(summary,null,2)+'\n');
  console.log(JSON.stringify(metric));
  return manifest;
}

const target = ['--target','tripo-h35'];
const size = large ? [] : ['--preview'];
const scope = ['--part','chest','--front','local'];
const closed = capture('chest.js','closed',[...scope,...size,...target,
  '--passes','all','--hero','--player','play','--authored','--transparent']);
const bowl = capture('basin.js','well',[...size,...target,'--part','basin','--critical-top','inlay']);
// Use an unrelated comparison image on purpose. It must not appear in a registered view.
invoke(['build','chest.js','comparison.html','--reference','well/top-beauty.png']);
assert.equal(invoke(['audit','comparison.html']).reference,true);
const check = invoke(['views','comparison.html','unused',...scope,'--preset','turnaround',
  ...size,'--hero','--player','play','--dry-run','--json']);
assert.equal(check.snapshotId,closed.snapshotId);
assert.equal(check.sourceId,closed.sourceId);
assert.deepEqual(check.cameras,closed.views);
assert.deepEqual(check.companions,closed.companions);
const opened = capture('comparison.html','opened',[...scope,'--time','0.5','--preview',
  '--passes','all','--transparent','--player','play']);
assert.notEqual(closed.snapshotId,opened.snapshotId);
assert.equal(closed.sourceId,opened.sourceId);
assert.equal(opened.handoff,null);
const four = [...scope,...target,'--preview','--views','right,left,front,back','--passes','beauty'];
const cardinal = capture('chest.js','sides',four);
const repeat = capture('comparison.html','repeat',four);
for (const field of ['sourceId','snapshotId','pose','views','frame','lighting','handoff'])
  assert.deepEqual(cardinal[field],repeat[field]);
assert.equal(cardinal.snapshotId,closed.snapshotId);
assert.equal(cardinal.files.filter(f=>f.path.endsWith('.png')).length,4);
assert.deepEqual(cardinal.views.map(v=>v.id),['front','left','back','right']);
for (const name of ['wide','tall','shallow','symmetric'])
  capture(name+'.js',name,['--size','240x240']);

for (const flags of [['--time=-1'],['--part','helper'],['--views','left,left'],
  ['--input-views','front,bottom',...target],['--size','4097x4097']]) {
  const error = invoke(['views','chest.js','rejected','--preset','turnaround',
    ...(flags[0]==='--part' ? [] : scope),...flags,'--json'],false,false);
  assert(error && !existsSync(join(root,'rejected')));
}
assert.equal(invoke(['verify-export','well','--json']).packageId,bowl.packageId);
assert.equal(invoke(['verify-export','closed','--json']).packageId,closed.packageId);
