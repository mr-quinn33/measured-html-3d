import assert from 'node:assert/strict';
import test from 'node:test';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join, resolve } from 'node:path';
import { design } from '../../../skills/build-html-3d/scripts/export/run.mjs';
import { describe, planTurnaround } from '../../../skills/build-html-3d/scripts/export/turnaround/request.mjs';

const body = "s.box('a',[1,3,1],[2,4,2],'#297786');";
const plan = (opts = {}, src = body) => describe(planTurnaround(src,opts).metadata, true);

test('A dry run binds one source to a planned set and needs no live driver', () => {
  const six = plan();
  assert.equal(six.settings.width,2048);
  assert.equal(six.frame.margin,123);
  assert.deepEqual(six.passes,['beauty','clay','mask']);
  assert.equal(six.files.length,20);
  assert.equal(six.handoff,null);
  assert.equal(six.coverage,null);
  assert.equal(six.files.at(-1),'manifest.json');
  const opts = { target:'tripo-h35', 'input-views':'right,front',
    'critical-top':'a', authored:true, transparent:true, preview:true };
  const p = plan(opts);
  assert.equal(p.settings.width,512);
  assert.equal(p.lighting.studio.color,'#808080');
  assert.ok(p.lighting.authored.sky);
  assert.equal(p.handoff.ready,null);
  assert.deepEqual(p.handoff.inputs,{front:'front-beauty.png',right:'right-beauty.png'});
  assert.ok(p.files.includes('tripo-h35.json') && p.files.includes('hero-beauty.png'));
  assert.ok(p.files.includes('back-alpha.png') && p.files.includes('top-authored.png'));
  assert.equal(p.sourceId,six.sourceId);
  assert.equal(p.snapshotId,six.snapshotId);
  assert.equal(plan({views:'front,left,back,right',passes:'beauty',
    'critical-top':'unknown'}).files.filter(f=>f.endsWith('.png')).length,4);
});

test('Turnaround respects the kit HTML trust boundary and keeps the existing JS snapshot', t => {
  const uri = p=>fileURLToPath(new URL('../../../'+p,import.meta.url));
  const fan = design(uri('skills/build-html-3d/assets/examples/fan.js'),true);
  assert.throws(()=>plan({},fan),e=>e.code==='AMBIGUOUS_SELECTION' && e.candidates.includes('base'));
  assert.deepEqual(plan({whole:true},fan),plan({whole:true},design(uri('examples/fan.html'),true)));
  const dir = fs.mkdtempSync(resolve('.turnaround-'));
  const file = join(dir,'custom.html');
  t.after(()=>{fs.unlinkSync(file);fs.rmdirSync(dir)});
  fs.writeFileSync(file,'<script>new THREE.WebGLRenderer()</script>');
  assert.throws(()=>design(file,true),e=>e.code==='UNSUPPORTED_RENDERER');
  fs.writeFileSync(file,fs.readFileSync(uri('examples/fan.html'),'utf8')+'<!-- shell edit -->');
  assert.throws(()=>design(file,true),/differs/);
});

test('Invalid requests and missing finishes cannot be silent', () => {
  for(const opts of [{hidden:true},{pairs:'data'}, {units:'yards'}, {background:'orange'},
    {'critical-top':'gone'},{'missing-finish':'other'},{'input-views':'front,left'}])
    assert.throws(()=>plan(opts));
  const incomplete = plan({'missing-finish':'threejs'});
  assert.match(incomplete.warnings.join(' '),/Three\.js/);
  assert.equal(incomplete.renderer.missingFinish,'threejs');
  assert.throws(()=>plan({'missing-finish':'threejs',strict:true}),/omissions/);
  const translucent = body.replace("'#297786'", "{color:'#297786',opacity:.2}");
  assert.match(plan({},translucent).warnings.join(' '),/Translucent/);
  assert.throws(()=>plan({strict:true},translucent), /omissions/);
  assert.equal(plan({part:'a'},body+translucent.replace("'a'","'b'")).warnings.length,0);
});
