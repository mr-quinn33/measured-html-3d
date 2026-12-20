import { accessSync, constants, existsSync, statSync } from 'node:fs';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../',import.meta.url));
const remedies = {
  NODE: 'Install Node.js 20 or newer.',
  LAYOUT: 'Extract the whole skill again, including scripts and viewer assets.',
  WRITE: 'Choose a writable output parent directory.',
  DRIVER: 'Install playwright-core separately and set HTML3D_PLAYWRIGHT to its module directory.',
  BROWSER: 'Set CHROME_PATH or --browser to a working Chromium executable.',
  WEBGL2: 'Enable WebGL 2 and check graphics drivers and browser policy.',
};
function failure(code) {
  return Object.assign(Error(code + ' · ' + remedies[code]), { code });
}

function driver() {
  const local = createRequire(import.meta.url);
  try {
    if (process.env.HTML3D_PLAYWRIGHT) return local(process.env.HTML3D_PLAYWRIGHT).chromium;
    for (const request of [local,createRequire(resolve('package.json'))])
      for (const name of ['playwright-core','playwright']) {
        try { return request(name).chromium; }
        catch (e) { if (e.code !== 'MODULE_NOT_FOUND') throw e; }
      }
  } catch { /* Never echo module paths or environment contents. */ }
  throw failure('DRIVER');
}

export async function launch(browser = process.env.CHROME_PATH) {
  if (browser && !existsSync(browser)) throw failure('BROWSER');
  const chromium = driver();
  try {
    return await chromium.launch({ ...(browser ? {executablePath:resolve(browser)} : {channel:'chrome'}),
      headless:true, timeout:20000 });
  } catch { throw failure('BROWSER'); }
}

export async function diagnose({ full=false, browser, directory='.' } = {}) {
  const checks = [];
  function record(code,ok,info={}) {
    checks.push({code,ok,...(ok ? info : {remedy:remedies[code]})});
  }
  record('NODE', Number(process.versions.node.split('.')[0]) >= 20, {version:process.versions.node});
  const files = ['SKILL.md', 'LICENSE', 'agents/openai.yaml',
    ...['authoring','reconstruction','rendering','testing','exports','exports-zh-CN'].map(f => 'references/'+f+'.md'),
    ...['fit','glb','html3d','preview','source','doctor'].map(f => 'scripts/'+f+'.mjs'),
    ...['capture','files','lines','masks','png','pose','raster','run','sheet','surface','views']
      .map(f => 'scripts/export/'+f+'.mjs'),
    ...['plan','profile','studio','request','measure','review','verify','run']
      .map(f => 'scripts/export/turnaround/'+f+'.mjs'),
    'references/turnaround.md', 'references/turnaround-zh-CN.md',
    'assets/examples/landmarks.json', 'assets/examples/fan-dimensions.json',
    ...['fan','headland','orrery','relay','signal','starter'].map(f => 'assets/examples/'+f+'.js'),
    ...['math.js','scene.js','geometry.js','controls.js','visibility.js','renderer.js','shell.html','style.css']
      .map(f => 'assets/viewer/'+f)];
  try {
    for (const file of files) {
      const path = resolve(root,file);
      if (!statSync(path).isFile()) throw failure('LAYOUT');
      accessSync(path,constants.R_OK);
    }
    record('LAYOUT',true);
  } catch { record('LAYOUT',false); }
  try {
    accessSync(directory,constants.W_OK | constants.X_OK);
    record('WRITE',statSync(directory).isDirectory());
  } catch { record('WRITE',false); }
  if (full || browser) {
    let instance;
    try {
      instance = await launch(browser);
      record('DRIVER',true);
      record('BROWSER',true,{version:instance.version()});
      const page = await instance.newPage({offline:true});
      const limits = await page.evaluate(()=>{
        const gl = document.createElement('canvas').getContext('webgl2');
        return gl && { texture:gl.getParameter(gl.MAX_TEXTURE_SIZE),
          renderbuffer:gl.getParameter(gl.MAX_RENDERBUFFER_SIZE), samples:gl.getParameter(gl.MAX_SAMPLES) };
      });
      record('WEBGL2',!!limits,limits);
    } catch (e) {
      record(instance ? 'WEBGL2' : e.code === 'DRIVER' ? 'DRIVER' : 'BROWSER', false);
    } finally { await instance?.close().catch(()=>{}); }
  }
  return {ok:checks.every(c=>c.ok),checks};
}

export async function doctor(options={}) {
  const report = await diagnose(options);
  if (!options.quiet) console.log(options.json ? JSON.stringify(report) :
    report.checks.map(c=>c.code+' '+(c.ok ? 'OK '+JSON.stringify(c) : c.remedy)).join('\n'));
  if (!report.ok) process.exitCode = 1;
  return report;
}
