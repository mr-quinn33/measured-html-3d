// Run with a fresh directory, HTML3D_VALIDATOR and the optional browser driver.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { createHash } from 'node:crypto';
import { readFileSync, mkdirSync, realpathSync, renameSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { home,read } from '../../../skills/build-html-3d/scripts/source.mjs';
import { runAsset } from '../../../skills/build-html-3d/scripts/export/package.mjs';
import { snapshot } from '../../../skills/build-html-3d/scripts/export/pose.mjs';
import { readAsset,validateAsset } from '../reader/index.mjs';
import { inspect } from './inspect.mjs';

const { chromium } = createRequire(import.meta.url)(process.env.HTML3D_PLAYWRIGHT || 'playwright-core');
const digest = data => createHash('sha256').update(data).digest('hex');
function streams({doc,get}) {
  return doc.accessors.map(({type,count},id) => {
    const size = {SCALAR:1,VEC2:2,VEC3:3,VEC4:4}[type];
    const values = new Float64Array(count*size);
    for (let i=0;i<count;i++) {
      if (size===1) values[i] = get(id,i);
      else values.set(get(id,i),i*size);
    }
    return digest(values);
  });
}
const out = resolve(process.argv[2]);
mkdirSync(out);
assert.equal(realpathSync(out),out);
const browser = await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH});
const report = {readerSHA256:digest(readFileSync(new URL('../reader/index.mjs',import.meta.url))),
  node:process.version,browser:browser.version(),errors:[],network:[],rows:[]};
try {
  const page = await browser.newPage({viewport:{width:1160,height:750},offline:true,serviceWorkers:'block'});
  page.setDefaultTimeout(15000);
  let url;
  page.on('pageerror',e => report.errors.push(e.message));
  page.on('console',m => { if (m.type()==='error') report.errors.push(m.text()); });
  page.on('request',r => {
    if (!r.url().startsWith('data:') && r.url()!==url) report.network.push(r.url().split(':')[0]);
  });
  for (const name of ['fan','starter','orrery','signal','headland','relay']) {
    const input = join(home,'assets/examples',name+'.js');
    const source = read(input), pose = snapshot(source);
    let baseline;
    for (const preset of ['animated','editable']) {
      const id = name+'-'+preset, dir = join(out,id), stage = join(out,'stage');
      const {bytes} = await runAsset(input,stage,{preset});
      renameSync(stage,dir);
      const manifest = JSON.parse(readFileSync(join(dir,'manifest.json')));
      for (const entry of manifest.files) assert.equal(digest(readFileSync(join(dir,entry.path))),entry.sha256);
      const file = join(dir,preset==='animated'?'scene.glb':'scene.gltf');
      const {validatorVersion,issues} = await validateAsset(file);
      assert.equal(issues.numErrors+issues.numWarnings,0,JSON.stringify(issues.messages.slice(0,3)));
      const asset = readAsset(file,manifest);
      const stats = inspect(name,source,pose,asset,manifest);
      const signature = digest(JSON.stringify([stats,streams(asset),asset.doc.meshes,asset.doc.nodes,asset.doc.materials,
        asset.doc.textures,asset.doc.samplers,asset.doc.animations,asset.images.map(digest),manifest.losses]));
      if (baseline) assert.equal(signature,baseline);
      baseline = signature;
      url = pathToFileURL(join(dir,'preview.html')).href;
      await page.goto(url);
      await page.waitForFunction(() => document.querySelector('output').textContent !== 'Loading…');
      assert.equal(await page.textContent('output'),stats.materials+' materials');
      const screenshot = id+'.png';
      await page.screenshot({path:join(out,screenshot),fullPage:true});
      assert.deepEqual(report.errors,[]);
      assert.deepEqual(report.network,[]);
      report.rows.push({id,bytes,validatorVersion,errors:issues.numErrors,warnings:issues.numWarnings,
        info:issues.numInfos,signature,screenshot,losses:manifest.losses,stats});
      console.log(id,JSON.stringify(stats));
    }
  }
} finally {
  writeFileSync(join(out,'report.json'),JSON.stringify(report,null,2)+'\n');
  await browser.close();
}
