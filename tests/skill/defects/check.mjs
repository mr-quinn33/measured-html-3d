import assert from 'node:assert/strict';
import { mkdirSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { audit, bundle, load } from '../../../skills/build-html-3d/scripts/source.mjs';

// Two keys seated on a plinth, with a deliberately concealed latch.
// Keep the dimensions and reference coordinates in the assertions independent.
function design(fault) {
  return `
s.set({ title:'Keys', shadows:1024, playing:false,
  surface:${JSON.stringify(fault === 'shader' ? 'missingPigment();' : '')} });
s.box('plinth',[0,0,-.5],[7,4,1],'#eee8dd');
s.box('red',[-1.5,0,${fault === 'float' ? 1.25 : 1}],[1,1,2],'#cb331d',
  {pick:${fault !== 'target'}});
s.box('blue',[1.5,0,1],[1,1,2],'#266cc0');
s.box('latch',[0,0,-.5],[.5,.5,.5],'#111111',{visible:false});
${fault === 'echo' ? "s.box('copy',[-2.8,0,1],[1,1,2],'#cb331d');" : ''}
s.label('red',[0,0,1.1],'Red');
s.label('blue',[${fault === 'labels' ? -3 : 0},0,1.1],'Blue');
s.view('front','Front',{target:[${fault === 'empty' ? 30 : fault === 'drift' ? .5 : 0},0,0],
  span:${fault === 'crop' ? 6.5 : 10},yaw:0,pitch:0,aspect:1});
s.view('side','Shadow',{yaw:35,pitch:35,padding:1.35});
s.onPick(hit=>{
  if(hit?.id==='red') s.pose('red',{at:[-1.5,0,.5]});
  return true;
});`;
}

const dir = resolve(process.argv[2] || '');
assert(process.argv[2], 'Supply a fresh output directory');
mkdirSync(dir);
const { chromium } = createRequire(import.meta.url)(process.env.HTML3D_PLAYWRIGHT || 'playwright-core');
const browser = await chromium.launch(process.env.CHROME_PATH ?
  { executablePath:process.env.CHROME_PATH } : { channel:'chrome' });
try {
  console.log(browser.version());
  for (const fault of ['good','crop','float','echo','target','labels','drift','empty','shader']) {
    const source = design(fault);
    const scene = load(source);
    const html = bundle(source,'Keys');
    audit(html);
    const file = resolve(dir, fault + '.html');
    writeFileSync(file, html, { flag:'wx' });
    const page = await browser.newPage({ offline:true, viewport:{ width:600, height:600 } });
    page.setDefaultTimeout(10000);
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
    page.on('request', r => { if (r.url() !== pathToFileURL(file).href) errors.push('dependency'); });
    await page.goto(pathToFileURL(file).href);
    await page.waitForFunction(() => window.html3d?.ready || window.html3dError);
    const failure = await page.evaluate(() => window.html3dError);
    await page.screenshot({path:resolve(dir, fault + '.png')});
    if (fault === 'shader') {
      assert.match(failure, /missingPigment/i);
      assert(!errors.includes('dependency'));
      console.log(fault, failure.slice(0,160));
    } else {
      assert(!failure, failure);
      const report = await page.evaluate(() => {
        const v = window.html3d;
        const labels = [...document.querySelectorAll('#labels span')].map(n=>n.getBoundingClientRect());
        const [a,b] = labels;
        return {
          pixels:v.coverage().pixels,
          latch:v.scene.node('latch').shown,
          x:v.camera.project([-1.5,0,1])[0],
          left:v.camera.project([-3.5,0,0])[0],
          overlap:Math.min(a.right,b.right)>Math.max(a.left,b.left) &&
            Math.min(a.bottom,b.bottom)>Math.max(a.top,b.top),
          sizes:labels.map(n=>n.width)
        };
      });
      console.log(fault, JSON.stringify(report));
      assert.equal(report.latch,false);
      assert.equal(report.pixels === 0, fault === 'empty');
      if (fault !== 'empty') {
        assert.equal(report.left < 0, fault === 'crop');
        assert(Math.abs(report.x - (fault === 'crop' ? 300-900/6.5 : fault === 'drift' ? 180 : 210)) < .01);
        assert(report.sizes.every(w=>w>0));
        assert.equal(report.overlap, fault === 'labels');
        assert.equal(scene.bounds('red').lo[2] - scene.bounds('plinth').hi[2], fault === 'float' ? .25 : 0);
        // A cast shadow on the floor is valid. An extra upright intercepting this ray is not.
        const extra = scene.firstHit({o:[-2.8,-10,1],d:[0,1,0]});
        assert.equal(extra?.id, fault === 'echo' ? 'copy' : undefined);
        if (fault === 'good' || fault === 'target') {
          await page.mouse.click(210,240);
          const pressed = await page.evaluate(()=>window.html3d.scene.bounds('red').center[2]);
          assert.equal(pressed, fault === 'good' ? .5 : 1);
        }
        if (fault === 'good') {
          await page.getByRole('button',{name:'Shadow',exact:true}).click();
          await page.waitForFunction(()=>window.html3d.view === 'side');
          await page.evaluate(()=>window.html3d.render());
          await page.screenshot({path:resolve(dir,'shadow.png')});
        }
      }
      assert.deepEqual(errors,[]);
    }
    await page.close();
  }
} finally {
  await browser.close();
}
