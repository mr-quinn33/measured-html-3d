// Run node tests/skill/turnaround/review.mjs NEW_DIRECTORY with the local browser driver.
// Isolated review UI fixture. The full package checks run separately.
import assert from 'node:assert/strict';
import { mkdirSync, writeFileSync, existsSync, copyFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { digest, resource } from '../../../skills/build-html-3d/scripts/source.mjs';
import { launch } from '../../../skills/build-html-3d/scripts/doctor.mjs';
import { capture, withBrowser } from '../../../skills/build-html-3d/scripts/export/capture.mjs';
import { raster } from '../../../skills/build-html-3d/scripts/export/raster.mjs';
import { masks } from '../../../skills/build-html-3d/scripts/export/masks.mjs';
import { surface } from '../../../skills/build-html-3d/scripts/export/surface.mjs';
import { studio } from '../../../skills/build-html-3d/scripts/export/turnaround/studio.mjs';
import { planFrame } from '../../../skills/build-html-3d/scripts/export/turnaround/plan.mjs';
import { filesFor, handoffFor, passesFor, sides, inputLimit } from '../../../skills/build-html-3d/scripts/export/turnaround/profile.mjs';
import { renderReview } from '../../../skills/build-html-3d/scripts/export/turnaround/review.mjs';

assert(process.argv[2], 'Supply a fresh output directory');
const root = resolve(process.argv[2]);
mkdirSync(root);
const file = name => resolve(root, name);
const save = (name,data) => writeFileSync(file(name), data, {flag:'wx'});
const source = resource('assets/examples/fan.js');
const {scene,views,frame,companions} = planFrame(source,{whole:true, size:'384x384', hero:true, player:'desk'});
const settings = {width:384,height:384,passes:passesFor({passes:'all',authored:true,transparent:true}),
  target:'tripo-h35',inputViews:sides};
const m = {views,frame,companions,settings,sourceId:digest(source),snapshotId:digest(JSON.stringify(scene)),
  metresPerUnit:scene.metresPerUnit,pose:scene.pose,lighting:{studio:studio()},renderer:{name:'WebGL 2'},
  coverage:{status:'unknown',feature:'upper face'},warnings:['Check fine wire visibility.'],losses:scene.losses};
const files = filesFor(m);
const write = (id, role, data) => {
  const item = files.find(f=>f.view===id && f.role===role);
  item.bytes = data.length;
  save(item.path,data);
};
await withBrowser({}, async page => {
  const neutral = {studio:m.lighting.studio};
  for (const v of [...views,...companions]) {
    write(v.id,'beauty',await capture(page,scene,v,neutral));
    if (v.projection==='perspective') continue;
    write(v.id,'clay',await capture(page,scene,v,{...neutral,clay:true}));
    write(v.id,'alpha',await capture(page,scene,v,{...neutral,transparent:true}));
    const samples = raster(scene,v);
    for (const e of [...masks(samples,v),...surface(samples,v)]) write(v.id,e.role,e.data);
  }
  for (const v of views) write(v.id,'authored',await capture(page,scene,v));
});
m.handoff = handoffFor(m,files);
save('review.html',renderReview(m));
save('manifest.json',JSON.stringify(m));
save('tripo-h35.json',JSON.stringify(m.handoff,null,2)+'\n');
const wrong = structuredClone(m);
wrong.handoff.inputs.right = 'top-beauty.png';
assert.throws(()=>renderReview(wrong),/mapping/);
const inspection = {...m,settings:{...settings,target:null,inputViews:[]},handoff:null};
const marker = '</script><img src="https:' + '//invalid.invalid/bad">';
const safe = renderReview({...inspection,warnings:[marker],pose:{...m.pose,part:marker},metresPerUnit:marker});
assert(!safe.includes(marker));
save('inspection.html',safe);
const subset = {...m, companions:[], coverage:{status:'missing',feature:'lid'},
  views:views.slice(0,4),settings:{...settings, passes:['beauty'],inputViews:['front','left']}};
subset.handoff=handoffFor(subset,files);
save('subset.html',renderReview(subset));
save('limited.html',renderReview({...m, handoff:handoffFor(m,files.map(f=>({...f,bytes:inputLimit})))}));
mkdirSync(file('partial'));
for (const f of files.filter(f=>f.role==='beauty' && f.view!=='right')) copyFileSync(file(f.path),file('partial/'+f.path));
save('partial/review.html',renderReview(m));

const browser = await launch();
try {
  const page=await browser.newPage({offline:true,hasTouch:true,viewport:{width:1440,height:900}});
  const issues=[];
  page.on('request', r=>{ if (!r.url().startsWith('file:')) issues.push('remote request'); });
  page.on('pageerror',e=>issues.push(e.message));
  page.on('console',e=>{ if(e.type()==='error') issues.push(e.text()); });
  page.setDefaultTimeout(5000);
  const go = name=>page.goto(pathToFileURL(file(name)).href);
  const capturePage = name=>page.screenshot({path:file(name+'.png'),fullPage:true});
  const fit = async width=>{
    await page.setViewportSize({width,height:width>900?900:780});
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  };
  await go('review.html');
  await capturePage('sheet');
  assert.equal(await page.locator('#views article').count(),6);
  assert(await page.locator('#views').evaluate(el=>el.getBoundingClientRect().bottom<=innerHeight));
  assert.match(await page.locator('#coverage').textContent(),/unknown/);
  const imageLoaded = page.waitForEvent('popup');
  await page.locator('[data-view=front] a.full').click();
  const image = await imageLoaded;
  await image.waitForLoadState();
  assert.equal(image.url(),pathToFileURL(file('front-beauty.png')).href);
  assert.equal(await image.locator('img').evaluate(el=>el.naturalWidth),384);
  await image.close();
  const inputFiles = Object.values(m.handoff.inputs).join('\n');
  assert.equal(await page.locator('#inputs').inputValue(),inputFiles);
  // Isolate the system clipboard while exercising both copy paths.
  await page.evaluate(()=>Object.defineProperty(navigator,'clipboard',{value:{writeText:async value=>window.copied=value}}));
  await page.locator('#copy').click();
  assert.equal(await page.evaluate(()=>window.copied),inputFiles);
  await page.evaluate(()=>{ navigator.clipboard.writeText = async()=>{ throw Error('denied'); }; });
  await page.locator('#copy').click();
  await page.waitForFunction(()=>document.activeElement.id==='inputs');
  assert.equal(await page.locator('#inputs').evaluate(e=>e.value.slice(e.selectionStart,e.selectionEnd)),inputFiles);
  for (const pass of settings.passes.filter(p=>p!=='depth')) {
    await page.locator('[data-pass="'+pass+'"]').press('Enter');
    await page.waitForFunction(()=>[...document.images].every(i=>i.complete && i.naturalWidth>0));
    const selected=await page.locator('#views .eligible').count();
    assert.equal(selected,pass==='beauty'?4:0);
    assert.equal(await page.locator('#companions .eligible').count(),0);
    if(pass==='alpha')await capturePage('alpha');
    const ids = pass === 'part' || pass === 'material';
    assert.equal(await page.locator('#id-note').isVisible(),ids);
    if (ids) {
      assert.match(await page.locator('#views img').first().evaluate(el=>getComputedStyle(el).filter),/id-colors/);
      await capturePage(pass);
    }
    assert.equal(await page.locator('.raw:visible').count(),pass==='depth-preview'?6:0);
    for(const v of views) {
      const card = page.locator('[data-view="'+v.id+'"]');
      const name = v.id + '-' + pass + '.png';
      assert.equal(await card.locator('a.full').getAttribute('href'),name);
      assert.equal(await card.locator('img').getAttribute('src'),name);
      assert(existsSync(file(name)));
      if (pass==='depth-preview') assert.equal(await card.locator('.raw').getAttribute('href'),v.id+'-depth.f32');
    }
    assert.equal(await page.locator('#inputs').inputValue(),inputFiles);
    assert.equal(await page.locator('#companions img[src$="-beauty.png"]').count(),2);
  }
  await page.locator('[data-pass=beauty]').click();
  for(const w of [1080,800,390,320]) {
    await fit(w);
    if(w===390)await capturePage('phone');
  }
  await page.locator('[data-pass=clay]').tap();
  assert.equal(await page.locator('.eligible').count(),0);
  await fit(1080);
  await go('subset.html');
  assert.equal(await page.locator('#views article').count(),4);
  assert.equal(await page.locator('.eligible').count(),2);
  assert.match(await page.locator('#coverage').textContent(),/Coverage gap/);
  assert.equal(await page.locator('#inputs').inputValue(),'front-beauty.png\nleft-beauty.png');
  await capturePage('subset');
  await fit(320);
  await page.locator('.jump').tap();
  await page.waitForFunction(()=>{
    const r=document.getElementById('coverage').getBoundingClientRect();
    return r.top>=0 && r.bottom<=innerHeight;
  });
  await fit(1080);
  await go('inspection.html');
  assert.equal(await page.locator('#handoff').count(),0);
  assert.equal(await page.locator('#record dd').first().textContent(),marker);
  assert.equal(await page.locator('#notes li').first().textContent(),marker);
  assert.equal(await page.locator('.eligible').count(),0);
  await go('limited.html');
  assert.equal(await page.locator('#copy').count(),0);
  assert.equal(await page.locator('.eligible').count(),0);
  assert.match(await page.locator('#handoff').textContent(),/20 MiB/);
  assert.deepEqual(issues,[]);
  await go('partial/review.html');
  assert.equal(await page.locator('.missing:visible').count(),1);
  assert(await page.locator('#copy').isDisabled());
  assert.match(await page.locator('#status').textContent(),/right-beauty/);
  assert.equal(await page.locator('[data-view=right] a.full').getAttribute('href'),null);
  assert.equal(await page.locator('[data-view=right] .eligible').count(),0);
  assert(issues.every(msg=>msg.includes('ERR_FILE_NOT_FOUND')));
  console.log(browser.version(), 'offline sheet, passes, input and refusal checks passed');
} finally {await browser.close();}
