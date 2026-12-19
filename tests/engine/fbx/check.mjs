import {createRequire} from 'node:module';
import {readFileSync,writeFileSync,mkdirSync,readdirSync} from 'node:fs';
import {join,dirname} from 'node:path';
import assert from 'node:assert/strict';
const {chromium}=createRequire(import.meta.url)(process.env.HTML3D_PLAYWRIGHT);
const [source,out,family]=process.argv.slice(2);
mkdirSync(out);
const modules=['build/three.module.js','build/three.core.js','examples/jsm/loaders/FBXLoader.js','examples/jsm/libs/fflate.module.js','examples/jsm/curves/NURBSCurve.js','examples/jsm/curves/NURBSUtils.js'];
const origin='https://offline.invalid/';
const routes=new Map(modules.map(id=>[id,['application/javascript',readFileSync(join(process.env.HTML3D_THREE,id))]]));
routes.set('',['text/html','<!doctype html><style>body{margin:0}</style><script type="importmap">{"imports":{"three":"/build/three.module.js"}}</script>']);
routes.set('source.fbx',['application/octet-stream',readFileSync(source)]);
for(const file of readdirSync(dirname(source),{withFileTypes:true})) {
  if(file.isFile() && file.name.endsWith('.png')) routes.set(file.name,['image/png',readFileSync(join(dirname(source),file.name))]);
}
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH});
try {
 const page=await browser.newPage({offline:true,serviceWorkers:'block',viewport:{width:800,height:800}});
 const rejected=[],errors=[],textures=[];
 page.on('pageerror',e=>errors.push(e.message));
 page.on('console',m=>{if(m.type()==='error'||m.type()==='warning') errors.push(m.text())});
 await page.route('**/*',route=>{
   const url=route.request().url(), key=decodeURIComponent(url.slice(origin.length));
   if(!url.startsWith(origin)||!routes.has(key)) {rejected.push(url); return route.abort()}
   const [contentType,body]=routes.get(key);
   if(contentType==='image/png') textures.push(key);
   return route.fulfill({contentType,body});
 });
 await page.goto(origin);
 const stats=await page.evaluate(async()=>{
  const T=await import('three'), {FBXLoader}=await import('/examples/jsm/loaders/FBXLoader.js');
  const manager=new T.LoadingManager();
  const ready=new Promise((ok,fail)=>{manager.onLoad=ok;manager.onError=fail});
  const object=await new FBXLoader(manager).loadAsync('/source.fbx');
  await ready;
  const scene=new T.Scene(), renderer=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});
  renderer.setSize(800,800);
  document.body.appendChild(renderer.domElement);
  scene.background=new T.Color(0xe7edf1);
  const sun=new T.DirectionalLight(0xffeed7,2);
  sun.position.set(3,5,4);
  scene.add(object,sun,new T.HemisphereLight(0xffffff,0x737a81,2));
  const box=new T.Box3().setFromObject(object,true), center=box.getCenter(new T.Vector3());
  const radius=box.getSize(new T.Vector3()).length()/2;
  const camera=new T.PerspectiveCamera(36,1,radius/50,radius*20);
  camera.position.copy(center).addScaledVector(new T.Vector3(.45,.23,1).normalize(),radius*2.85);
  camera.lookAt(center);
  const mixer=new T.AnimationMixer(object);
  if(object.animations.length) {
    const action=mixer.clipAction(object.animations[0]);
    action.setLoop(T.LoopOnce,1);action.clampWhenFinished=true;action.play();
  }
  const materials=new Set();let meshes=0,mapped=0;
  object.traverse(o=>{
   if(!o.isMesh)return;
   meshes++; materials.add(o.material.name);
   if(o.material.map?.image?.width) mapped++;
  });
  const calibration={};
  const rule=object.getObjectByName('rule');
  if(rule){
    calibration.size=new T.Box3().setFromObject(rule,true).getSize(new T.Vector3()).toArray();
    const {normal}=rule.geometry.attributes;
    const directions=new Set();
    for(let i=0;i<normal.count;i++){
      directions.add(new T.Vector3().fromBufferAttribute(normal,i).toArray().map(Math.round).join());
    }
    calibration.faces=[...directions];
    for(const name of ['mirrorA','mirrorB']){
      const m=object.getObjectByName(name);
      const {normal,uv}=m.geometry.attributes;
      const [a,b,c]=[0,1,2].map(i=>new T.Vector2().fromBufferAttribute(uv,i));
      calibration[name]={
        area:b.sub(a).cross(c.sub(a)),
        normal:new T.Vector3().fromBufferAttribute(normal,0).transformDirection(m.matrixWorld).toArray()
      };
    }
  }
  window.sample=t=>{
    mixer.setTime(t);scene.updateMatrixWorld(true);renderer.render(scene,camera);
    const parts={};
    for(const id of ['rotor','blade-0','guard','rule','hinge','arm','mirrorA','mirrorB']){
      const o=object.getObjectByName(id);
      if(o) parts[id]={parent:o.parent.name,position:o.getWorldPosition(new T.Vector3()).toArray(),
        x:new T.Vector3(1,0,0).transformDirection(o.matrixWorld).toArray()};
    }
    return {t,parts,triangles:renderer.info.render.triangles};
  };
  return {calibration,version:T.REVISION,units:object.userData.unitScaleFactor,box,meshes,mapped,materials:[...materials],clips:object.animations.map(c=>c.duration)};
 });
 const samples=[];
 for(const t of [0,0.5,1,1.5,2]) {
  samples.push(await page.evaluate(t=>window.sample(t),t));
  if(t<=0.5) await page.screenshot({path:join(out,'time-'+t+'.png')});
 }
 const report={browser:browser.version(),stats,samples,textures,errors,rejected};
 writeFileSync(join(out,'report.json'),JSON.stringify(report,null,2));
 console.log(stats,textures,errors.slice(0,3),rejected);
 assert.deepEqual(rejected,[]);
 assert.deepEqual(errors,[]);
 assert.equal(stats.units,100);
 assert.equal(stats.mapped,stats.meshes);
 assert.ok(['fan','ruler'].includes(family));
 const near=(a,b)=>assert.ok(Math.hypot(...a.map((x,i)=>x-b[i]))<1e-5,JSON.stringify({a,b}));
 if(family==='fan'){
   assert.equal(stats.meshes,183);
   assert.equal(stats.materials.length,9);
   assert.deepEqual(stats.clips,[2]);
   near([stats.box.max.y-stats.box.min.y],[.3216]);
   for(const {t,parts} of samples){
     const theta=(11+192*t)*Math.PI/180;
     near(parts.rotor.position,[0,.206,0]);
     near(parts.rotor.x,[Math.cos(theta),-Math.sin(theta),0]);
     near(parts['blade-0'].x,parts.rotor.x);
     near(parts.guard.x,[1,0,0]);
     near(parts.guard.position,[0,.206,0]);
     assert.equal(parts['blade-0'].parent,'rotor');
   }
 }else{
   assert.equal(stats.meshes,26);
   assert.equal(stats.materials.length,3);
   assert.deepEqual(stats.clips,[]);
   const {size,faces,mirrorA,mirrorB}=stats.calibration;
   assert.equal(faces.length,6);
   near(mirrorA.normal,[-1/9,4/9,8/9]);
   near(mirrorB.normal,[1/9,4/9,8/9]);
   assert.ok(mirrorA.area*mirrorB.area<0);
   function verify(dims,parts){
     near(dims,[.2,.01,.02]);
     assert.equal(parts.arm.parent,'hinge');
     near(parts.hinge.position,[.02,.03,-.06]);
     near(parts.arm.position,[.04,.03,-.06]);
   }
   const {parts}=samples[0];
   verify(size,parts);
   assert.throws(()=>verify(size.map(x=>x*100),parts),assert.AssertionError);
   assert.throws(()=>verify(size,{...parts,arm:{...parts.arm,parent:'World'}}),assert.AssertionError);
 }
} finally {await browser.close()}
