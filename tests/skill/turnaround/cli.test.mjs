import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { join, resolve } from 'node:path';
import fs from 'node:fs';
import { chest, basin, symmetric } from './fixtures/index.mjs';
import { bundle } from '../../../skills/build-html-3d/scripts/source.mjs';

const cli = fileURLToPath(new URL('../../../skills/build-html-3d/scripts/html3d.mjs', import.meta.url));
const preset = ['--preset','turnaround'];
const target = ['--target','tripo-h35'];
const browser = {skip:process.env.HTML3D_CLI_BROWSER !== '1'};
function workspace(t) {
  const dir = fs.mkdtempSync(resolve('.turnaround-cli-'));
  t.after(()=> {
    for (const e of fs.readdirSync(dir, {withFileTypes:true})) {
      const p = join(dir,e.name);
      if (e.isDirectory()) {
        for (const n of fs.readdirSync(p)) fs.unlinkSync(join(p,n));
        fs.rmdirSync(p);
      } else fs.unlinkSync(p);
    }
    fs.rmdirSync(dir);
  });
  function invoke(ok,args) {
    const result = spawnSync(process.execPath,[cli,...args,'--json'],
      {cwd:dir,encoding:'utf8',windowsHide:true,timeout:90000});
    assert.equal(result.status,ok ? 0 : 1,result.stderr || result.error?.message);
    assert.equal(ok ? result.stderr : result.stdout,'');
    const report = JSON.parse(ok ? result.stdout : result.stderr);
    assert.equal(report.ok,ok);
    return report;
  }
  return {
    dir, run:(...args)=>invoke(true,args), fail:(...args)=>invoke(false,args),
    save:(file,data)=>fs.writeFileSync(join(dir,file),data,{flag:'wx'}),
  };
}

test('The CLI plans trusted designs and matching HTML without a browser or output', t=>{
  const {dir,save,run,fail} = workspace(t);
  save('chest.js',chest);
  save('chest.html',bundle(chest,'Study'));
  const args = ['查验',...preset,...target,'--front','local','--time','0.5',
    '--part','chest','--player','play','--hero','--dry-run','--browser','absent'];
  const report = run('views','chest.js',...args);
  assert.deepEqual(run('views','chest.html',...args),report);
  assert.equal(report.frame.margin,123);
  assert.equal(report.handoff.ready,null);
  assert.equal(report.pose.time,.5);
  assert.deepEqual(report.companions.map(v=>v.id),['hero','player']);
  const ambiguous = fail('views','chest.js','absent',...preset,'--dry-run');
  assert.equal(ambiguous.code,'AMBIGUOUS_SELECTION');
  assert.ok(ambiguous.candidates.includes('chest'));
  assert.ok(!ambiguous.candidates.includes('helper'));
  for (const flags of [
    [...target], ['--preset','bogus'], [...preset,'--part','unknown'],
    [...preset,'--whole','--input-views','front,left'],
    [...preset,'--whole',...target,'--input-views','front,top'],
    [...preset,'--whole','--size','5000x5000'],
  ]) assert.ok(fail('views','chest.js','absent',...flags,'--dry-run').error);
  assert.ok(fail('maps','chest.js','absent',...preset).error);
  assert.ok(fail('views','missing.js','absent',...preset).error);
  assert.deepEqual(fs.readdirSync(dir).sort(),['chest.html','chest.js']);
});

test('Read back legacy numeric packages without accepting an injected handoff',t=>{
  const {dir,save,run,fail} = workspace(t);
  save('box.js',symmetric);
  const old=run('maps','box.js','maps','--size','128x128');
  const checked=run('verify-export','maps','--expect-snapshot',old.snapshotId);
  assert.equal(checked.version,1);
  assert.ok(!('handoff' in checked));
  const path=join(dir,'maps','manifest.json');
  const manifest=JSON.parse(fs.readFileSync(path));
  manifest.handoff={ready:true};
  fs.writeFileSync(path,JSON.stringify(manifest));
  assert.match(fail('verify-export','maps').error,/Legacy/);
});

test('One input set, separate top warning, verified readback and atomic failure',browser,t=>{
  const {dir,save,run,fail}=workspace(t);
  save('bowl.js',basin);
  const args=['views','bowl.js','set',...preset,...target,'--part','basin','--critical-top','inlay',
    '--size','180x180','--passes','all','--authored','--transparent'];
  const dry=run(...args,'--dry-run');
  const report=run(...args);
  assert.deepEqual(report.files,dry.files);
  assert.deepEqual(report.cameras,dry.cameras);
  assert.equal(report.snapshotId,dry.snapshotId);
  assert.equal(report.coverage.status,'missing');
  assert.ok(report.coverage.counts.top>0);
  assert.equal(report.handoff.ready,true);
  assert.deepEqual(report.handoff.order,['front','left','back','right']);
  const check=()=>run('verify-export','set','--expect-snapshot',report.snapshotId);
  assert.equal(check().packageId,report.packageId);
  assert.equal(fail('verify-export','set','--expect-snapshot','0'.repeat(64)).code,'SNAPSHOT_MISMATCH');
  assert.match(fail(...args).error,/exists/);
  const broken = "s.set({surface:'color=brokenPigment();'});"+symmetric;
  save('fault.js',broken);
  assert.match(fail('views','fault.js','aborted',...preset,'--preview').error,/brokenPigment/);
  assert.equal(fs.existsSync(join(dir,'aborted')),false);
  assert.equal(check().packageId,report.packageId);
  assert.ok(!fs.readdirSync(dir).some(n=>n.startsWith('.html3d-export-')));
  fs.unlinkSync(join(dir,'set','front-beauty.png'));
  assert.ok(fail('verify-export','set').error);
});
