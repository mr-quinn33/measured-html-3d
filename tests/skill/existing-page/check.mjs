import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {copyFileSync, mkdirSync, readFileSync, writeFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';

const [, , root, binary, out] = process.argv;
assert(root && binary && out, 'Supply Three.js folder, esbuild executable and fresh output directory');
const {chromium} = createRequire(import.meta.url)(process.env.HTML3D_PLAYWRIGHT || 'playwright-core');
const dir = resolve(out);
mkdirSync(dir);
const lib = resolve(root, 'build/three.module.js');
const license = readFileSync(resolve(root, 'LICENSE'), 'utf8');
assert.match(license, /MIT License/);
const hash = value => createHash('sha256').update(value).digest('hex');
const inventory = () => [lib, resolve(root,'build/three.core.js')].map(f => hash(readFileSync(f)));
const original = inventory();

// Existing application. Y up, centimetres, scaled parent and one draw per change.
const host = `
import * as T from 'three';
const renderer = new T.WebGLRenderer({antialias:true});
document.body.append(renderer.domElement);
const scene = new T.Scene(), camera = new T.PerspectiveCamera(42,1,1,100);
scene.background = new T.Color(0x142330);
camera.position.set(10,9,17);
camera.lookAt(0,4,0);
const lift = new T.Group();
lift.scale.y = 2;
scene.add(lift);
function cube(x,y,z,w,h,d,color){
  const mesh = new T.Mesh(new T.BoxGeometry(w,h,d),new T.MeshStandardMaterial({color}));
  mesh.position.set(x,y,z);
  lift.add(mesh);
  return mesh;
}
cube(0,.25,0,7,.5,4,0x366886);
cube(0,2,-1.4,1,4,.6,0x7baabc);
const tray = cube(0,.75,0,5,.5,2,0xffaa35);
scene.add(new T.HemisphereLight(0xffffff,0x7190ae,2));
const light = new T.DirectionalLight(0xfff4ea,2);
light.position.set(4,6,3);
scene.add(light);
const button = document.querySelector('button');
function draw(){
  camera.aspect = innerWidth/innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth,innerHeight);
  renderer.render(scene,camera);
}
button.onclick = () => {
  const up = tray.position.y < 1;
  tray.position.y = up ? 3.75 : .75;
  button.textContent = up ? 'Lower' : 'Raise';
  draw();
};
addEventListener('resize', draw);
draw();
`;
const edit = host.replace('function draw(){', `
const point = new T.Vector3();
const initial = tray.getWorldPosition(point).y;
function draw(){
  const travel = tray.getWorldPosition(point).y - initial;
  document.querySelector('output').textContent = travel + ' cm';`);
const wrong = edit.replace('tray.getWorldPosition(point).y - initial','tray.position.y - .75');

function build(id, source) {
  const cwd = resolve(dir,id);
  mkdirSync(cwd);
  writeFileSync(resolve(cwd,'app.js'),source);
  const js = execFileSync(resolve(binary),['app.js','--bundle','--minify','--legal-comments=inline',
    '--alias:three='+lib],{cwd,encoding:'utf8',windowsHide:true,maxBuffer:8e6});
  assert(!/<\/script/i.test(js));
  const notice = license.replaceAll('&','&amp;').replaceAll('<','&lt;');
  const html = `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width">
<title>Bench lift</title><style>body{margin:0;color:white;font:18px system-ui}
canvas{display:block}nav,details{position:fixed;left:16px;top:12px}button{font:inherit;padding:10px}
details{top:auto;bottom:10px;background:#142330;max-height:60vh;overflow:auto;width:85vw}
pre{white-space:pre-wrap}</style><nav><button>Raise</button> <output></output></nav>
<details><summary>Three.js license</summary><pre>${notice}</pre></details><script>${js}</script>`;
  const file = resolve(cwd,'lift.html');
  writeFileSync(file,html);
  const solo = resolve(cwd,'solo');
  mkdirSync(solo);
  const moved = resolve(solo,'New name.html');
  copyFileSync(file,moved);
  console.log(id,hash(html));
  return pathToFileURL(moved).href;
}

const browser = await chromium.launch({executablePath:process.env.CHROME_PATH});
try {
  console.log(browser.version(),execFileSync(resolve(binary),['--version'],{encoding:'utf8'}).trim());
  for (const [id,source] of Object.entries({host,edit,wrong})) {
    const url = build(id,source);
    const page = await browser.newPage({offline:true});
    const errors = [];
    page.on('request',r=>{ if(r.url()!==url) errors.push('extra request'); });
    page.on('pageerror',e=>errors.push(e.message));
    page.on('console',m=>{ if(m.type()==='error') errors.push(m.text()); });
    await page.goto(url);
    const button = page.locator('button');
    assert.equal(await page.locator('canvas').count(),1);
    assert.equal(await page.locator('pre').textContent(),license);
    for (const width of [800,375]) {
      await page.setViewportSize({width,height:620});
      const states = [];
      for (const phase of ['start','up','return']) {
        if (phase !== 'start') await button.click();
        assert.equal(await button.textContent(),phase==='up'?'Lower':'Raise');
        const value = await page.locator('output').textContent();
        await page.screenshot({path:resolve(dir,id,width+'-'+phase+'.png')});
        const image = await page.screenshot({clip:{x:0,y:85,width,height:430}});
        states.push([value,hash(image)]);
      }
      assert.notEqual(states[0][1],states[1][1]);
      assert.equal(states[0][1],states[2][1]);
      const values = states.map(s=>s[0]);
      console.log(id,width,values);
      if(id==='host') assert.deepEqual(values,['','','']);
      else {
        assert.deepEqual(values,['0 cm',id==='wrong'?'3 cm':'6 cm','0 cm']);
        assert.equal(values[1]==='6 cm',id==='edit');
      }
    }
    await page.close();
    assert.deepEqual(errors,[]);
  }
  assert.deepEqual(inventory(),original);
} finally {
  await browser.close();
}
