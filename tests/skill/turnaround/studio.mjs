// Run node tests/skill/turnaround/studio.mjs NEW_DIRECTORY [--large] with a local browser.
import assert from 'node:assert/strict';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pixels } from '../../export/views/png.mjs';
import { resource } from '../../../skills/build-html-3d/scripts/source.mjs';
import { snapshot } from '../../../skills/build-html-3d/scripts/export/pose.mjs';
import { capture, withBrowser } from '../../../skills/build-html-3d/scripts/export/capture.mjs';
import { studio, studioRenderer } from '../../../skills/build-html-3d/scripts/export/turnaround/studio.mjs';
import { views } from '../../../skills/build-html-3d/scripts/export/views.mjs';
import { raster } from '../../../skills/build-html-3d/scripts/export/raster.mjs';

const [, , output, large] = process.argv;
assert(output && (!large || large === '--large'), 'Supply a fresh directory and optionally --large');
mkdirSync(output);
assert.throws(() => studio('lavender'), /background/);
assert.throws(() => studioRenderer(''), /Incompatible/);

const design = `
s.set({ sky:'#b60012', horizon:'#000037', light:'#ff2000', intensity:6,
  ambient:.04, exposure:.35, shadows:256, seekable:true, live:true,
  surface:'if(region==2.) color = world.z>300000. ? vec3(.1,.8,.33) : vec3(.08,.25,.7+seconds*.1);' });
s.group('stand',{at:[100000,200000,300000]},()=>{
  s.sphere('paint',[0,0,0],1.4,'#bb3344',{tag:2, segments:64,rows:48});
  s.box('lamp',[0,2,0],[.6,.8,1.6],{color:'#f38829',emit:12},{bevel:.06});
  s.box('post',[0,-2,0],[.6,.8,1.6],{color:'#7c7c7c',metal:.85},{bevel:.06});
});
`;
const sample = snapshot(design, {time:1});
const view = { id:'front', projection:'orthographic', width:384,height:384,
  origin:[100010,200000,300000],right:[0,1,0],up:[0,0,1],forward:[-1,0,0],
  ppu:48,near:1,far:24 };
const pixel = (data, x, y, width=384) => Array.from(data.subarray(4*(x+width*y),4*(x+width*y+1)));
const keep = JSON.stringify(sample);

await withBrowser({},async page=>{
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('request', () => errors.push('Unexpected request'));
  const save = async (name, scene, camera, opts) => {
    const png = await capture(page,scene,camera,opts);
    assert.equal(png.readUInt32BE(16),camera.width);
    assert.equal(png.readUInt32BE(20),camera.height);
    if (opts.studio) assert.ok(['sRGB','iCCP'].includes(png.toString('ascii',37,41)));
    writeFileSync(join(output,name+'.png'),png,{flag:'wx'});
    return pixels(png,camera.width,camera.height,4);
  };
  const render = (name, options={}) => save(name,sample,view,{studio:studio(),...options});
  const alpha = await render('alpha',{transparent:true});
  const clay = await render('clay',{clay:true,transparent:true});
  const {part} = raster(sample,view);
  let edges=0, cover=0;
  assert.equal(pixel(alpha,0,0)[3],0);
  assert.equal(pixel(alpha,192,192)[3],255);
  // Compare full interiors separately from the one-pixel silhouette boundary.
  function uniformPatch(i) {
    for (let y=-1;y<=1;y++) for (let x=-1;x<=1;x++)
      if (!!part[i] !== !!part[i+x+y*view.width]) return false;
    return true;
  }
  for (let i=0;i<part.length;i++) {
    const a=alpha[i*4+3];
    assert.equal(clay[i*4+3],a);
    if (a>0 && a<255) edges++;
    if (part[i]) cover++;
    if (a !== (part[i] ? 255 : 0))
      assert(!uniformPatch(i),'Render and numeric mask differ beyond the one-pixel edge');
  }
  assert(cover>15000);
  if (!edges) console.log('No intermediate coverage on this device. Subpixel edges unverified.');
  const green=pixel(alpha,192,166), blue=pixel(alpha,192,218), amber=pixel(alpha,288,192);
  assert(green[1]>green[2] && blue[2]>blue[1],'Absolute world detail not retained');
  assert(amber[0]>amber[1] && amber[1]>amber[2] && amber[0]<255,'Lost highlight detail');
  const neutral=pixel(alpha,96,192);
  assert(Math.max(...neutral.slice(0,3))-Math.min(...neutral.slice(0,3))<=1);
  assert.notDeepEqual(clay,alpha);
  console.log('rotated camera at large origin', {green,blue,amber,neutral,edges,cover});
  const gray=await render('gray');
  for(const name of ['gray','light','dark']){
    const settings=studio(name), matte=parseInt(settings.color.slice(1,3),16);
    const solid=name==='gray'?gray:await render(name,{studio:settings});
    let maxDelta=0;
    for(let i=0;i<part.length;i++){
      const a=alpha[4*i+3]/255;
      assert.equal(solid[4*i+3],255);
      for(let j=0;j<3;j++){
        const k=4*i+j;
        if(!a)assert.equal(solid[k],matte);
        maxDelta=Math.max(maxDelta,Math.abs(solid[k]-(alpha[k]*a+matte*(1-a))));
      }
    }
    assert(maxDelta<=2);
    console.log(name,{matte,maxDelta});
  }
  await assert.rejects(render('invalid',{studio:{...studio(),exposure:3}}), /unmodified/);
  const authored=await render('authored',{studio:undefined});
  assert.notDeepEqual(pixel(authored,0,0),pixel(authored,0,383));
  assert.deepEqual(gray,await render('again'));
  assert.equal(JSON.stringify(sample),keep);

  const perspective=await save('hero',sample,{...view,id:'hero',projection:'perspective',
    origin:[100006,200000,300000],sx:.5,sy:.5},{studio:studio()});
  const p=pixel(perspective,320,192);
  assert(p[0]>p[1] && p[1]>p[2],'Projected amber marker missed the expected ray');
  await assert.rejects(capture(page,sample,{...view,near:25},{studio:studio()}),/projection/);

  const fan=snapshot(resource('assets/examples/fan.js'));
  for(const size of large?[400,2048,4096]:[400]){
    const [bottom]=views(fan.bounds,{ids:['bottom'],width:size,height:size,
      margin:Math.max(24,Math.ceil(size*.06))});
    const frame={...bottom,projection:'orthographic'};
    const result=await save('bottom-'+size,fan,frame,{studio:studio()});
    const center=pixel(result,size/2,size/2,size);
    assert(Math.min(...center.slice(0,3))>24);
    assert.deepEqual(pixel(result,0,0,size),[128,128,128,255]);
    if(size===400){
      const old=await save('original',fan,bottom,{});
      const custom=await save('original-frame',fan,frame,{});
      assert.deepEqual(pixel(custom,0,0,size),pixel(old,0,0,size));
      assert(pixel(old,200,200)[1]<center[1]);
    }
    console.log(size,center);
  }
  assert.deepEqual(errors,[]);
  console.log(page.context().browser().version(),await page.evaluate(()=>{
    const {gl}=window.fixedFrame;
    const ext=gl.getExtension('WEBGL_debug_renderer_info');
    return ext && gl.getParameter(ext.UNMASKED_RENDERER_WEBGL);
  }));
});
