import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {createRequire} from 'node:module';
import {mkdirSync, readFileSync, writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';
import {png} from '../../../skills/build-html-3d/scripts/export/png.mjs';

assert(process.argv[2], 'Supply a fresh directory');
const cwd = resolve(process.argv[2]);
mkdirSync(cwd);
const file = name => resolve(cwd, name);
const cli = fileURLToPath(new URL('../../../skills/build-html-3d/scripts/html3d.mjs', import.meta.url));
const run = (...args) => execFileSync(process.execPath, [cli, ...args], {cwd, encoding:'utf8'});
const save = (name, data) => writeFileSync(file(name), data, {flag:'wx'});
const data = {
  size:[600,480], tolerance:1,
  camera:{target:[.3,0,3.4], yaw:0, pitch:0, distance:20, span:11},
  solve:['span','targetX','targetZ'],
  points:[
    {world:[-3,-1,0],pixel:[120,420]},
    {world:[3,-1,0],pixel:[480,420]},
    {world:[-3,-1,6],pixel:[120,60]},
    {world:[3,-1,6],pixel:[480,60]},
    {name:'inside right',world:[2,-1,5],pixel:[420,120],holdout:true}
  ]
};
save('points.json', JSON.stringify(data));
const report = JSON.parse(run('fit','points.json'));
assert(report.withinTolerance && report.holdoutRmsPx < 1e-6);
assert(Math.abs(report.camera.span - 10) < 1e-6);
console.log(report);
data.points.at(-1).pixel[0] += 8;
save('wrong.json', JSON.stringify(data));
assert.throws(() => run('fit','wrong.json'), e => {
  const wrong = JSON.parse(e.stdout);
  return e.status === 1 && wrong.fitRmsPx < 1e-6 && Math.abs(wrong.holdoutRmsPx - 8) < 1e-6;
});

// Independent pixel sketch. Only this synthetic plate permits a temporary local overlay.
const rgb = Buffer.alloc(600*480*3, 245);
for (let y=60; y<420; y++) for (let x=120; x<480; x++) {
  if (y>=120 && x>=180 && x<420) continue;
  rgb.fill(72, (600*y+x)*3, (600*y+x+1)*3);
}
const plate = png(600,480,rgb);
save('private.png',plate);
const source = `
s.set({title:'Portal', description:'Illustrative scale and depth', metresPerUnit:.01});
s.box('west',[-2.5,0,2.5],[1,2,5],'#254154');
s.box('east',[2.5,0,2.5],[1,2,5],'#254154');
s.box('cap',[0,0,5.5],[6,2,1],'#d18c40');
s.view('match','Front',${JSON.stringify(report.camera)});
s.view('reverse','Behind',{target:[0,0,3],yaw:146,pitch:23,distance:20,span:14});
s.test('Opening and seat',()=>{
  const a=s.bounds('east'), b=s.bounds('west'), c=s.bounds('cap');
  s.expect(a.lo[0]-b.hi[0]===4 && a.hi[2]===c.lo[2] && b.hi[2]===c.lo[2],'Opening changed');
});
`;
save('portal.js',source);
run('check','portal.js');
run('build','portal.js','local.html','--reference','private.png');
assert.equal(JSON.parse(run('audit','local.html')).reference,true);
mkdirSync(file('solo'));
run('build','portal.js','solo/renamed.html');
const audit = JSON.parse(run('audit','solo/renamed.html'));
assert.equal(audit.reference,false);
const html = readFileSync(file('solo/renamed.html'),'utf8');
for (const marker of [plate.toString('base64'),'private.png',cwd]) assert(!html.includes(marker));
run('extract','solo/renamed.html','recovered.js');
run('build','recovered.js','rebuilt.html');
assert.equal(readFileSync(file('rebuilt.html'),'utf8'),html);
console.log(audit);
run('views','portal.js','registered','--passes','lines','--views','front,right,back','--size','600x480');

const {chromium} = createRequire(import.meta.url)(process.env.HTML3D_PLAYWRIGHT || 'playwright-core');
const browser = await chromium.launch({executablePath:process.env.CHROME_PATH});
try {
  const page = await browser.newPage({offline:true,viewport:{width:600,height:480}});
  page.setDefaultTimeout(6000);
  const issues = [];
  page.on('pageerror',e=>issues.push(e.message));
  page.on('console',m=>{if(m.type()==='error') issues.push(m.text());});
  page.on('request',r=>{if(!r.url().startsWith('file:')) issues.push(r.url());});
  for(const name of ['local.html','solo/renamed.html']){
    await page.goto(pathToFileURL(file(name)).href);
    await page.waitForFunction(()=>window.html3d?.ready);
    if(name==='local.html'){
      await page.click('#compare');
      await page.waitForSelector('#comparison',{state:'visible'});
    }
    const [x,y] = await page.evaluate(()=> {
      const s = html3d.scene, p = s.bounds('east');
      return html3d.camera.project([p.lo[0],p.lo[1],p.hi[2]]);
    });
    console.log(name,x,y);
    assert(Math.hypot(x-420,y-120)<1);
    await page.screenshot({path:file(name==='local.html'?'overlay.png':'front.png')});
  }
  await page.getByRole('button',{name:'Behind',exact:true}).click();
  await page.waitForFunction(()=>Math.abs(html3d.lens.yaw-146)<.01);
  await page.screenshot({path:file('behind.png')});
  assert.deepEqual(issues,[]);
} finally {await browser.close();}
