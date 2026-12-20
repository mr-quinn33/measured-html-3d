import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';

const [, , root, binary, out] = process.argv;
assert(root && binary && out, 'Supply local Three.js folder, esbuild executable and a new directory');
const dir = resolve(out);
mkdirSync(dir);
const file = name => resolve(dir,name);
const {chromium} = createRequire(import.meta.url)(process.env.HTML3D_PLAYWRIGHT || 'playwright-core');

// Original synthetic survey. Each pyramid has an outward-facing base and four sides.
// Units and the conversion to the host's metre convention come from the survey brief.
const obj = [
  'o West','v -9 0 3','v -3 0 3','v -3 0 -3','v -9 0 -3','v -6 6 0',
  'f 1 2 5','f 2 3 5','f 3 4 5','f 4 1 5','f 4 3 2 1',
  'o East','v 3 0 3','v 9 0 3','v 9 0 -3','v 3 0 -3','v 6 9 0',
  'f 6 7 10','f 7 8 10','f 8 9 10','f 9 6 10','f 9 8 7 6',
].join('\n');
writeFileSync(file('survey.obj'),obj);
writeFileSync(file('samples.json'),JSON.stringify({East:18,West:12}));
const license = readFileSync(resolve(root,'LICENSE'),'utf8');
assert.match(license,/MIT License/);
const app = `
import * as T from 'three';
import {OBJLoader} from 'reader';
import source from './survey.obj';
import values from './samples.json';
const scene = new T.Scene();
const model = new OBJLoader().parse(source);
model.scale.setScalar(.01);
scene.add(model);
const renderer = new T.WebGLRenderer({antialias:true});
renderer.setSize(640,480,false);
renderer.setClearColor('#12243a');
document.body.append(renderer.domElement);
const camera = new T.OrthographicCamera(-.16,.16,.12,-.12,.01,3);
camera.position.set(0,.18,.42);
camera.lookAt(0,.04,0);
scene.add(new T.HemisphereLight(0xffffff,0x7398ba,1.5));
const sun = new T.DirectionalLight(0xffefcd,2.5);
sun.position.set(-2,5,3);
scene.add(sun);
for(const part of model.children){
  if(!Object.hasOwn(values,part.name)) throw Error('Missing sample');
  part.material = new T.MeshStandardMaterial({color:'#42b5ab',flatShading:true});
}
const draw = () => renderer.render(scene,camera);
const ray = new T.Raycaster();
renderer.domElement.onclick = event => {
  const r = event.currentTarget.getBoundingClientRect();
  ray.setFromCamera({x:2*(event.clientX-r.left)/r.width-1,y:1-2*(event.clientY-r.top)/r.height},camera);
  const picked = ray.intersectObject(model)[0]?.object;
  if(!picked) return;
  for(const part of model.children) part.material.color.set(part===picked?'#ffbe53':'#42b5ab');
  document.querySelector('output').textContent = picked.name + ' ' + values[picked.name] + ' °C';
  draw();
};
draw();
`;

// Trusted fixture only. The browser test reads bounds through an independent instrumented build.
const inspect = `
document.title = JSON.stringify(model.children.map(part=>{
  const box = new T.Box3().setFromObject(part);
  return [part.name,...box.min.toArray(),...box.max.toArray()];
}));
`;
const shell = `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width">
<title>Sample stations</title><style>body{background:#12243a;color:white;font:18px system-ui}
canvas{width:min(100%,640px);height:auto;display:block}pre{white-space:pre-wrap}</style>
<p>Station survey · synthetic example</p>`;
function build(name, geometry, probe=''){
  const values = JSON.parse(readFileSync(file('samples.json'),'utf8'));
  let html = shell;
  if(existsSync(file(geometry))){
    writeFileSync(file('main.js'),app.replace('./survey.obj','./'+geometry)+probe);
    const js = execFileSync(resolve(binary),['main.js','--bundle','--minify','--legal-comments=inline',
      '--loader:.obj=text','--alias:three='+resolve(root,'build/three.module.js'),
      '--alias:reader='+resolve(root,'examples/jsm/loaders/OBJLoader.js')],
    {cwd:dir,encoding:'utf8',windowsHide:true,maxBuffer:8e6});
    assert(!/<\/script/i.test(js));
    html += '<output>Pick a station</output><script>'+js+'</script>'+
      '<details><summary>Three.js license</summary><pre>'+
      license.replaceAll('&','&amp;').replaceAll('<','&lt;')+'</pre></details>';
  } else {
    html += '<p>Survey geometry unavailable. Positions and scale unverified.</p>'+
      '<p>West '+values.West+' °C · East '+values.East+' °C</p>';
  }
  assert(!html.includes(dir));
  writeFileSync(file(name+'.html'),html);
  mkdirSync(file(name));
  const moved = file(name+'/Station view.html');
  copyFileSync(file(name+'.html'),moved);
  console.log(name,createHash('sha256').update(html).digest('hex'));
  return pathToFileURL(moved).href;
}

const browser = await chromium.launch({executablePath:process.env.CHROME_PATH});
try {
  const page = await browser.newPage({offline:true,viewport:{width:800,height:650}});
  const errors = [];
  page.on('request',r=>{if(!r.url().startsWith('file:'))errors.push(r.url());});
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
  const expected = [['West',-.09,0,-.03,-.03,.06,.03],['East',.03,0,-.03,.09,.09,.03]];
  const bounds = async name => {
    await page.goto(build(name,'survey.obj',inspect));
    return JSON.parse(await page.title());
  };
  assert.deepEqual(await bounds('scale'),expected);
  writeFileSync(file('survey.obj'),obj.replace('v 6 9 0','v 6 90 0'));
  assert.notDeepEqual(await bounds('drift'),expected);
  writeFileSync(file('survey.obj'),obj);
  await page.goto(build('delivery','survey.obj'));
  for(const width of [800,375]){
    await page.setViewportSize({width,height:650});
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    const canvas = page.locator('canvas');
    const box = await canvas.boundingBox();
    for(const [x,value] of [[.3125,'West 12 °C'],[.6875,'East 18 °C']]){
      await canvas.click({position:{x:box.width*x,y:box.height*.56}});
      assert.equal(await page.locator('output').textContent(),value);
      console.log(width,value);
      await page.screenshot({path:file(width+'-'+value.split(' ')[0]+'.png')});
    }
  }
  await page.goto(build('fallback','absent.obj'));
  assert.equal(await page.locator('canvas').count(),0);
  assert.match(await page.locator('body').innerText(),/scale unverified\.[\s\S]+West 12 °C · East 18 °C/);
  assert.deepEqual(errors,[]);
} finally {
  await browser.close();
}
