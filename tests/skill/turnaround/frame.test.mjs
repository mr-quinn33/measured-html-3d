import test from 'node:test';
import assert from 'node:assert/strict';
import { load, tools } from '../../../skills/build-html-3d/scripts/source.mjs';
import { snapshot } from '../../../skills/build-html-3d/scripts/export/pose.mjs';
import { project, unproject } from '../../../skills/build-html-3d/scripts/export/views.mjs';
import { raster } from '../../../skills/build-html-3d/scripts/export/raster.mjs';
import {
  axesFor, heroView, planFrame, registeredViews, stableId,
} from '../../../skills/build-html-3d/scripts/export/turnaround/plan.mjs';

const { M } = tools;
const ids = ['front','left','back','right','top','bottom'];
const block = "s.box('block',[2,-1,3],[8,4,6],'#674535');";
const prop = `
  s.set({ sourceUnit:'cm', metresPerUnit:.01 });
  s.group('stand', {at:[12,5,1], turn:[0,0,90]}, () => {
    s.group('prop', {at:[4,2,3]}, () => {
      s.box('body',[0,0,0],[8,4,6],'#a6c2c8');
      s.box('key',[2,-2,1],[1,1,1],'#bd8031');
      s.box('off',[10,0,0],[4,4,4],'#ababab',{visible:false});
    });
    s.box('other',[55,5,5],[3,4,5],'#aaaaaa');
  });
  s.box('floor',[0,0,-1],[80,80,1],'#777777');
  s.group('hidden', {visible:false}, () => s.box('ghost',[0,0,0],[80,80,80],'#ffffff'));
  s.view('play','Existing game camera',{target:[10,9,4],distance:50,yaw:7,pitch:34,roll:5,aspect:1.5});
  s.view('plan','Plan',{span:80,pitch:90});
  s.view('tooNear','Close detail',{target:[10,9,4],distance:2});
`;
function near(a, b, tolerance = 1e-8) {
  assert.equal(a.length, b.length);
  for (let i = 0; i < a.length; i++) assert.ok(Math.abs(a[i]-b[i]) < tolerance, a+' vs '+b);
}

test('One frame places all six camera centers and screen up directions', () => {
  const { views, frame } = planFrame(block);
  assert.deepEqual(views.map(v=>v.id),ids);
  assert.equal(frame.margin,123);
  assert.deepEqual(frame.center,[2,-1,3]);
  const eyes = [[0,-1,0],[-1,0,0],[0,1,0],[1,0,0],[0,0,1],[0,0,-1]];
  const above = [[0,1,0],[0,-1,0]];
  views.forEach((v,i) => {
    assert.equal(v.projection,'orthographic');
    assert.equal(v.ppu,1802/8);
    near(M.unit(M.minus(v.origin,frame.center)),eyes[i]);
    near(v.up,i<4 ? [0,0,1] : above[i-4]);
    near(M.cross(v.right, v.up),eyes[i]);
    near(project(v,frame.center),[1024,1024,Math.hypot(8,4,6)]);
    near(unproject(v,project(v,[1,2,3])),[1,2,3]);
  });
  assert.deepEqual(views,registeredViews(frame,ids,2048));
  assert.deepEqual(views,planFrame(block,{views:'left,right,top,bottom,back,front'}).views);
  assert.deepEqual(views.slice(0,4),planFrame(block,{views:'right,back,left,front'}).views);
});

test('World pivot, latch and material stay fixed through selection, camera rotation and raster', () => {
  const plan = planFrame(prop,{part:'prop',front:'local',size:'256x256'});
  const { scene, frame, views } = plan;
  assert.deepEqual(scene,snapshot(prop,{part:'prop'}));
  assert.deepEqual(scene.parts.map(p=>p.name),['stand','prop','body','key']);
  assert.equal(scene.metresPerUnit,.01);
  assert.deepEqual(frame.center,[10.25,9,4]);
  near(M.multiply(frame.frameFromWorld,frame.worldFromFrame),M.identity());
  const point = scene.parts.at(-1).pivot;
  near(point,[12,11,5]);
  near(M.transform(frame.frameFromWorld,point),[2,-1.75,1]);
  assert.equal(views[0].ppu,26);
  // +X world is the front. The shifted latch appears right of center, on the viewer side from above.
  const xy = [[180,102],[173.5,102],[76,102],[82.5,102],[180,173.5],[180,82.5]];
  views.forEach((v,i) => near(project(v,point).slice(0,2),xy[i]));
  const front = raster(scene,views[0]);
  assert.equal(front.part[102*256+180],scene.parts.at(-1).id);
  assert.equal(raster(scene,views[2]).part[102*256+76],scene.parts[2].id);
  near(views[0].forward,[-1,0,0]);
  near(views[0].right,[0,1,0]);
  for (const angle of ['90','right','-270']) {
    const [v] = planFrame(prop,{part:'prop',front:angle,size:'256x256'}).views;
    near(v.origin,views[0].origin);
    near(project(v,point),project(views[0],point));
  }
});

test('Candidate roots omit hidden groups, exclusions prune descendants and an empty target fails', () => {
  assert.throws(()=>planFrame(prop),error=>{
    assert.equal(error.code,'AMBIGUOUS_SELECTION');
    assert.deepEqual(error.candidates,['stand','floor','prop']);
    return true;
  });
  assert.equal(planFrame(prop,{whole:true}).scene.draws.length,4);
  const opts={part:'stand',exclude:['floor','other']};
  const selected=planFrame(prop,opts);
  assert.deepEqual(selected.scene.parts.map(p=>p.name),['stand','prop','body','key']);
  assert.deepEqual(selected.selection,{whole:false,exclude:opts.exclude});
  assert.deepEqual(planFrame(prop,{part:'stand',exclude:['prop']}).scene.parts.map(p=>p.name),['stand','other']);
  for (const invalid of [
    {part:'prop',whole:true}, {part:'missing'}, {part:'off'}, {part:'ghost'}, {part:'hidden'},
    {part:'prop',exclude:['stand']}, {exclude:['bad']}, {exclude:['prop','prop']},
    {whole:true,front:'local'}, {part:'prop',front:'up'},
  ]) assert.throws(()=>planFrame(prop,invalid));
});

test('One absolute pose with frozen material and camera uses only one initialization and seek', () => {
  const src=block+`
    s.set({seekable:true});
    let n=0;
    s.onFrame(t=>{
      s.pose('block',{at:[++n,t,3],material:t?'#f9cf70':'#ee0000'});
    });
    s.view('game','Play',{distance:40,aspect:.5});
  `;
  const opts={time:'0.75',player:'game'};
  const a=planFrame(src,opts);
  assert.deepEqual(a.scene.parts[0].pivot,[2,.75,3]);
  assert.equal(a.scene.materials[0].color,'#f9cf70');
  assert.equal(a.scene.pose.time,.75);
  assert.deepEqual(a,planFrame(src,opts));
  assert.equal(a.companions[0].width,1024);
  assert.throws(()=>planFrame(src.replace('seekable:true','seekable:false'),opts),/Replay unavailable/);
  assert.throws(()=>planFrame(block,{time:'1'}),/Nonzero/);
  for (const time of ['',' ','-1','abc','Infinity','1e500','0xff'])
    assert.throws(()=>planFrame(src,{time}));
});

test('Companions stay out of elevation fitting and player keeps its own authored framing', () => {
  const opts={part:'prop',front:'local',size:'600x600'};
  const first=planFrame(prop,opts);
  const {views,companions,frame}=planFrame(prop,{...opts,player:'play','critical-top':'key'});
  assert.deepEqual(views,first.views);
  assert.deepEqual(companions.map(v=>v.id),['hero','player']);
  const [hero,player]=companions;
  assert.deepEqual(hero,heroView(frame,600));
  assert.equal(hero.projection,'perspective');
  assert.ok(hero.origin[2]>frame.center[2]);
  assert.equal(player.viewId,'play');
  assert.deepEqual([player.width,player.height],[600,400]);
  const expected=load(prop).camera('play',600,400);
  near(player.origin,expected.eye);
  for (const axis of ['right','up','forward']) near(player[axis],expected[axis]);
  near([player.near,player.far,player.sx,player.sy],[expected.near,expected.far,expected.sx,expected.sy]);
  for (const player of ['bad','plan','tooNear']) assert.throws(()=>planFrame(prop,{...opts,player}),/player/i);
  const exact={...opts,views:'front,left,back,right',passes:'beauty','critical-top':'key'};
  assert.deepEqual(planFrame(prop,exact).companions,[]);
  assert.equal(planFrame(prop,{...exact,hero:true}).companions[0].id,'hero');
});

test('Tight local vertex bounds remove rotation and preserve nonuniform scale and extreme proportions', () => {
  const geometry = `
    s.group('group',{at:[1024,-128,2048],turn:[23,-11,31],scale:[1,2,3]},()=>{
      s.box('head',[1,0,0],[2,3,4],'#246581');
    });
  `;
  const {frame}=planFrame(geometry,{front:'local'});
  near(frame.bounds.max,[1,3,6]);
  near(M.multiply(frame.worldFromFrame,frame.frameFromWorld),M.identity());
  const shear=geometry.replace("'#246581'","'#246581',{turn:[0,0,25]}");
  assert.throws(()=>planFrame(shear,{part:'head',front:'local'}),/shear/);
  for (const dims of [[20,2,3],[2,3,20],[20,4,.1]]) {
    const {views}=planFrame(block.replace('[8,4,6]',JSON.stringify(dims)),{size:'4096x4096'});
    near([views[0].ppu],[(4096-492)/20]);
    for (const v of views) {
      for (const [x,y,z] of M.corners({lo:[-1,-1,-1],hi:[1,1,1]})) {
        const [a,b]=project(v,[2+x*dims[0]/2,-1+y*dims[1]/2,3+z*dims[2]/2]);
        assert.ok([a,b].every(edge=>edge>=246-1e-5 && edge<=4096-246+1e-5));
      }
    }
  }
});

test('Preview and malformed requests, nonportable names and camera-dependent finish', () => {
  assert.equal(planFrame(block,{preview:true}).views[0].width,512);
  assert.equal(planFrame(block,{preview:true}).frame.margin,31);
  assert.equal(planFrame(block,{size:'128x128'}).frame.margin,24);
  for (const size of ['48x48','512','300x400','0x0','4097x4097','-2x-2','123.5x123.5'])
    assert.throws(()=>planFrame(block,{size}));
  for (const views of ['','left,','left,left','ground','hero']) assert.throws(()=>planFrame(block,{views}));
  assert.throws(()=>planFrame(block,{preview:true,size:'128x128'}));
  for (const id of ['../file','sample%2Fname','id@site','<node>','api_key=xyz','https:'+'//host','   ']) {
    assert.equal(stableId(id),false);
    assert.throws(()=>planFrame(block.replace('block',id)));
  }
  for (const front of ['left','back','right','front']) {
    const [x,y,z]=axesFor(front);
    near(M.cross(x,y),z);
  }
  assert.throws(()=>planFrame(block+"s.set({surface:'color.r=gl_FragCoord.x;'});"),/camera-independent/);
  assert.doesNotThrow(()=>planFrame(block+"s.set({surface:'/* eye */ color.r=sin(seconds);'});"));
});

test('A level inside one group still needs an explicit subject', () => {
  const level = `s.group('level',{},()=>{
    s.box('floor',[0,0,-.5],[100,100,1],'#aaaaaa');
    s.group('prop',{},()=>s.box('body',[0,0,1],[2,2,2],'#bb2222'));
    s.group('neighbor',{at:[12,0,0]},()=>s.box('marker',[0,0,3],[3,3,6],'#ffee88'));
  });`;
  assert.throws(()=>planFrame(level), error=>{
    assert.equal(error.code,'AMBIGUOUS_SELECTION');
    assert.deepEqual(error.candidates,['level','floor','prop','neighbor']);
    return true;
  });
  assert.throws(()=>planFrame(level,{exclude:['floor']}),/Ambiguous/);
  const withHelper=level+"s.box('helper',[0,0,0],[1,1,1],'#888888',{visible:false});";
  assert.throws(()=>planFrame(withHelper,{exclude:['helper']}),/Ambiguous/);
  const chosen = planFrame(level,{part:'prop'});
  assert.equal(chosen.views[0].ppu,901);
  assert.equal(chosen.scene.draws.length,1);
  assert.equal(planFrame(level,{whole:true}).scene.draws.length,3);
});

test('Embedded absolute paths do not belong in suggested or selected IDs', () => {
  const leaf='/example/fixture.obj';
  for (const id of ['source='+leaf,'source=T:'+leaf,'(' + leaf + ')','asset%2Fmissing']) {
    assert.equal(stableId(id),false);
    assert.throws(()=>planFrame(block.replace('block',id)),/portable part/);
  }
  assert.equal(stableId('prop:left/hinge'),true);
  assert.equal(stableId('外壳/铰链'),true);
});
