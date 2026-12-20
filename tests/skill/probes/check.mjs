import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const [, , kit, output] = process.argv;
assert(kit && output, 'Supply a trusted skill directory and a new output folder');
const { chromium } = createRequire(import.meta.url)(process.env.HTML3D_PLAYWRIGHT || 'playwright-core');
const cli = resolve(kit, 'scripts/html3d.mjs');
const dir = resolve(output);
mkdirSync(dir);

// Synthetic radio with a rear cover, a mute button and a tuning cursor on a track.
function radio(broken) {
  return `
s.set({title:'Tuner', playing:false, metresPerUnit:.01, clearFooter:true});
const shell = '#196d72', rim = '#d7a34a';
s.box('face',[0,-1.9,3],[10,.2,6],shell);
for (const i of [-1,1]) {
  s.box('end'+i,[4.9*i,0,3],[.2,3.6,6],shell);
  s.box('lid'+i,[0,0,3+2.9*i],[9.6,3.6,.2],shell);
}
s.box('battery',[0,-1.3,3],[4,1,2],'#d64631');
${broken ? '' : "s.box('cover',[0,1.9,3],[10,.2,6],shell);"}
s.rod('speaker',[-2.5,-2,3],[-2.5,-2.2,3],1.9,'#223345');
s.box('track',[2,-2.2,3],[4,.4,.4],rim);
s.box('cursor',[1,-2.2,3.7],[.5,.4,1],'#ffffff');
s.onFrame(t=>{
  const f = Math.sin(t*Math.PI)**2;
  s.pose('cursor',{at:[1+2*f,-2.2,3.7+${broken ? '.6*f' : '0'}]});
});
let muted=false;
s.action('Mute',()=>{
  muted=!muted;
  s.pose('speaker',{material:{color:muted?'#de5030':'#223345'}});
},{pressed:()=>muted});
if(typeof document!=='undefined'){
  const style=document.createElement('style');
  style.textContent='#actions .badge{display:none}@media(max-width:420px){#actions{position:relative}#actions .badge{position:absolute;inset:0;display:grid;place-items:center;background:#255065;pointer-events:auto}}';
  document.head.append(style);
  ${broken ? "const badge=document.createElement('span');badge.className='badge';badge.textContent='FM';document.getElementById('actions').append(badge);" : ''}
}
s.view('hero','Front',{yaw:0,pitch:0,span:18,target:[0,0,3]});
s.view('back','Rear',{yaw:165,pitch:10,span:18,target:[0,0,3]});
s.test('Cursor seated at rest',()=>s.expect(Math.abs(s.bounds('cursor').lo[2]-s.bounds('track').hi[2])<1e-6,'Gap at rest'));
`;
}

const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH });
try {
  console.log(browser.version());
  for (const id of ['complete', 'broken']) {
    const broken = id === 'broken';
    const cwd = resolve(dir, id);
    mkdirSync(cwd);
    mkdirSync(resolve(cwd, 'solo'));
    writeFileSync(resolve(cwd, 'design.js'), radio(broken));
    const run = (...args) => execFileSync(process.execPath, [cli, ...args], { cwd, encoding:'utf8' });
    run('check', 'design.js');
    run('build', 'design.js', 'solo/radio.html');
    const { sha256 } = JSON.parse(run('audit', 'solo/radio.html'));
    const page = await browser.newPage({ offline:true, viewport:{ width:960, height:640 } });
    const issues = [];
    const url = pathToFileURL(resolve(cwd, 'solo/radio.html')).href;
    page.on('request', r => { if (r.url() !== url) issues.push('extra request'); });
    page.on('pageerror', e => issues.push(e.message));
    page.on('console', m => { if (m.type() === 'error') issues.push(m.text()); });
    await page.goto(url);
    await page.waitForFunction(() => window.html3d?.ready, null, { timeout:5000 });
    async function probe(name, view, time) {
      const row = await page.evaluate(({ view, time }) => {
        const v = window.html3d, s = v.scene;
        v.choose(view);
        v.setPlaying(false);
        v.setTime(time);
        v.render();
        const rect = document.querySelector('#actions button').getBoundingClientRect();
        const x = rect.x + rect.width/2, y = rect.y + rect.height/2;
        return {
          size:[innerWidth,innerHeight], view:v.view, time:v.time,
          surface:v.pick(...v.camera.project([0,0,3.7]))?.id,
          gap:s.bounds('cursor').lo[2]-s.bounds('track').hi[2],
          target:document.elementFromPoint(x,y)?.textContent, x, y,
        };
      }, { view, time });
      await page.screenshot({ path:resolve(cwd, name + '.png') });
      await page.mouse.click(row.x, row.y);
      const button = page.locator('#actions button');
      row.muted = await button.getAttribute('aria-pressed');
      if (row.muted === 'true') await button.click();
      console.log(JSON.stringify({ id, name, sha256, ...row }));
      return row;
    }
    const hero = await probe('start', 'hero', 0);
    assert.equal(hero.surface, 'face');
    assert.equal(hero.muted, 'true');
    assert(Math.abs(hero.gap) < 1e-6);
    assert.equal((await probe('rear', 'back', 0)).surface, broken ? 'battery' : 'cover');
    assert(Math.abs((await probe('travel', 'hero', .5)).gap - (broken ? .6 : 0)) < 1e-6);
    assert(Math.abs((await probe('return', 'hero', 1)).gap) < 1e-6);
    await page.setViewportSize({ width:375, height:740 });
    const phone = await probe('phone', 'hero', 0);
    assert.equal(phone.target, broken ? 'FM' : 'Mute');
    assert.equal(phone.muted, String(!broken));
    assert.deepEqual(issues, []);
    await page.close();
  }
} finally {
  await browser.close();
}
