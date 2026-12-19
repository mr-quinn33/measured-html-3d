import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { join } from 'node:path';
import { mkdtempSync, renameSync, unlinkSync, rmdirSync, writeFileSync } from 'node:fs';
import { packageTextures } from '../../skills/build-html-3d/exporters/textures/index.mjs';
import { previewHTML } from '../../skills/build-html-3d/assets/viewer/materials/index.mjs';

const map = (colorSpace,...rgba) => ({ width:rgba.length/4,height:1,rgba:Uint8Array.from(rgba),colorSpace });
const sources = {
  paint:map('srgb',128,64,32,96, 32,128,192,255),
  orm:map('linear',50,100,150,255),
  bump:map('linear',255,128,255,255),
};
const materials = [
  {
    metallic:1, roughness:1, emissive:[0.5,0.5,0.5], normalScale:0.75, occlusionStrength:0.8,
    textures:{
      baseColor:{ id:'paint',sampler:{magFilter:9728} },
      normal:{ id:'bump' }, metallicRoughness:{ id:'orm' }, occlusion:{ id:'orm' },
      emissive:{ id:'paint',sampler:{magFilter:9728},texCoord:1 },
    },
  },
  { baseColor:[0.85,0.26,0.04,1], metallic:0.95, roughness:0.27 },
  { baseColor:[0.12,0.73,0.85,0.4], alphaMode:'BLEND' },
  { alphaMode:'MASK', textures:{baseColor:{id:'paint',scale:[4,1]}} },
];
const full = previewHTML(packageTextures(materials,sources));
const simple = previewHTML({ materials:[{ losses:['</script>'] }] });
assert.ok(!simple.includes('data:image/'));
assert.throws(() => previewHTML({ materials }),/Missing/);

const { chromium } = createRequire(import.meta.url)(process.env.HTML3D_PLAYWRIGHT || 'playwright-core');
const browser = await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH});
const root = fileURLToPath(new URL('./',import.meta.url));
const dir = mkdtempSync(join(root,'relocated-'));
const report = { browser:browser.version(), errors:[], network:[], probes:{} };
try {
  const page = await browser.newPage({viewport:{width:1160,height:750},offline:true,serviceWorkers:'block'});
  page.setDefaultTimeout(12000);
  page.on('pageerror',e => report.errors.push(e.message));
  page.on('console',m => { if (m.type() === 'error') report.errors.push(m.text()); });
  page.on('request',r => {
    if (!r.url().startsWith('data:') && r.url() !== pathToFileURL(join(dir,'preview.html')).href)
      report.network.push(r.url().split(':')[0]);
  });
  async function open(html,count) {
    const from = dir+'-source.html';
    writeFileSync(from,html,{flag:'wx'});
    const file = join(dir,'preview.html');
    renameSync(from,file);
    try {
      await page.goto(pathToFileURL(file).href);
      await page.waitForFunction(() => document.querySelector('output').textContent !== 'Loading…');
      assert.equal(await page.textContent('output'),count+' materials');
    } finally {
      unlinkSync(file);
    }
  }
  async function probe(name,card,x,expected) {
    const actual = await page.locator('canvas').nth(card).evaluate((canvas,x) =>
      Array.from(canvas.getContext('2d').getImageData(x,160,1,1).data),x);
    report.probes[name] = actual;
    expected.forEach((value,i) => {
      if (value !== null) assert.ok(Math.abs(value-actual[i]) <= 2,name+' measured '+actual);
    });
  }
  const select = index => page.selectOption('select',{index});
  await open(simple,1);
  await probe('untextured',0,160,[null,null,null,255]);
  await open(full,4);
  report.renderer = await page.evaluate(() => {
    const gl = document.createElement('canvas').getContext('webgl2');
    const info = gl.getExtension('WEBGL_debug_renderer_info');
    return gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER);
  });
  if (process.argv[2]) await page.screenshot({path:join(process.argv[2],'studio.png')});
  await probe('blend',2,160,[null,null,null,102]);
  await probe('mask',3,180,[0,0,0,0]);
  await probe('opaque',3,140,[null,null,null,255]);
  for (const [i,values] of [
    [1,[128,64,32]],[2,[150,150,150]],[3,[100,100,100]],[4,[91,91,91]],
    [5,[204,128,230]],[6,[20,92,140]],[7,[96,96,96]],
  ]) {
    await select(i);
    await probe('channel'+i,0,80,values);
  }
  await page.check('input');
  await select(5);
  await probe('mirror normal',0,80,[51,128,230]);
  await select(1);
  await probe('mirror base',0,80,[32,128,192]);
  if (process.argv[2]) await page.screenshot({path:join(process.argv[2],'mirror.png')});
  assert.deepEqual(report.errors,[]);
  assert.deepEqual(report.network,[]);
} finally {
  console.log(JSON.stringify(report,null,2));
  await browser.close();
  rmdirSync(dir);
}
