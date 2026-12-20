import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { join, resolve } from 'node:path';
import { deflateSync } from 'node:zlib';
import { digest } from '../../../skills/build-html-3d/scripts/source.mjs';
import { publish, verify } from '../../../skills/build-html-3d/scripts/export/files.mjs';
import { png, chunk } from '../../../skills/build-html-3d/scripts/export/png.mjs';
import { planFrame } from '../../../skills/build-html-3d/scripts/export/turnaround/plan.mjs';
import { studio } from '../../../skills/build-html-3d/scripts/export/turnaround/studio.mjs';
import { filesFor, handoffFor, inputSlots, passesFor } from '../../../skills/build-html-3d/scripts/export/turnaround/profile.mjs';

const source = `
  s.set({sourceUnit:'cm',metresPerUnit:.01});
  s.group('pivot',{at:[2,3,4],turn:[0,0,90]},()=>{
    s.box('cube',[1,1,0],[1,1,1],'#789abc');
  });
  s.view('play','Object',{aspect:1.5,distance:10,target:[1,4,4]});
`;
const sidecar = handoff => JSON.stringify(handoff,null,2)+'\n';
const review = '<script>throw Error("Never run this page from a package reader")</script>';

function alpha(width,height) {
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width);
  header.writeUInt32BE(height,4);
  header.set([8,6],8);
  return Buffer.concat([Buffer.from('89504e470d0a1a0a','hex'),chunk('IHDR',header),
    chunk('IDAT',deflateSync(Buffer.alloc(height*(4*width+1)))),chunk('IEND',Buffer.alloc(0))]);
}

// Reuse the planner for a rotated cube. Images are dimension fixtures, not a rendering test.
function fixture(options = {}) {
  const { scene, frame, selection, views, companions } =
    planFrame(source,{size:'80x80',front:'local',part:'cube',...options});
  const {draws,config,...frozen} = scene;
  const ids = views.map(v=>v.id), target = options.target ?? null;
  const m = {
    version:2, preset:'turnaround', sourceId:digest(source), snapshotId:digest(JSON.stringify(scene)),
    ...frozen, frame, selection, views, companions, warnings:[],
    settings:{ width:80,height:80,units:'mm',background:'gray',passes:passesFor(options),target,
      inputViews:inputSlots(ids,target,options['input-views']), criticalTop:null,
      authored:!!options.authored,transparent:!!options.transparent },
    lighting:{studio:studio(),authored:null}, renderer:{name:'WebGL 2',missingFinish:null},
    measurements:ids.map(view=>({view,pixels:1024,rectangle:[24,24,55,55]})),
    coverage:{feature:null,status:'unrequested',counts:{}},
  };
  if (options.authored) {
    const {sky,horizon,sun,light,ambient,intensity,shadows,exposure} = config;
    m.lighting.authored = {sky,horizon,sun,light,ambient,intensity,shadows,exposure};
  }
  const entries = [];
  for (const entry of filesFor(m)) {
    const {view,role} = entry;
    if (role === 'handoff') {
      m.handoff = handoffFor(m,entries);
      entries.push({...entry,data:sidecar(m.handoff)});
    } else if (role === 'review') entries.push({...entry,data:review});
    else {
      const {width,height} = [...views,...companions].find(c=>c.id===view);
      const data = role === 'depth' ? Buffer.alloc(width*height*4) :
        role === 'alpha' ? alpha(width,height) : png(width,height,Buffer.alloc(width*height*3));
      entries.push({...entry,data,bytes:data.length});
    }
  }
  if (!target) m.handoff = null;
  return {m,entries};
}

function workspace(t) {
  const dir = fs.mkdtempSync(resolve('.html3d-turnaround-'));
  t.after(() => {
    for (const child of fs.readdirSync(dir)) {
      const folder = join(dir,child);
      for (const file of fs.readdirSync(folder)) fs.unlinkSync(join(folder,file));
      fs.rmdirSync(folder);
    }
    fs.rmdirSync(dir);
  });
  return dir;
}

const full = {target:'tripo-h35',passes:'all',authored:true,transparent:true,hero:true,player:'play'};
test('Move and verify a rotated turnaround with identical images, all passes and two perspectives', async t=>{
  const dir = workspace(t);
  const {m,entries} = fixture(full);
  const initial = join(dir,'first'), moved = join(dir,'物件 1');
  const published = await publish(initial,m,entries.reverse());
  fs.renameSync(initial,moved);
  const {packageId,...rest} = published;
  assert.equal(packageId,digest(JSON.stringify(rest)));
  assert.deepEqual(await verify(moved),published);
  assert.equal(published.files.length,64);
  assert.equal(new Set(published.files.filter(f=>f.role==='beauty' && f.view!=='player').map(f=>f.sha256)).size,1);
  assert.deepEqual(Object.keys(published.handoff.inputs),['front','left','back','right']);
  await assert.rejects(publish(moved,m,entries),/exists/);
  for (const options of [{}, {target:'tripo-h35','input-views':'right,front',passes:'beauty'}]) {
    const item = fixture(options);
    const folder = join(dir,options.target ?? 'local');
    const result = await publish(folder,item.m,item.entries.map(({path,...entry})=>entry));
    assert.deepEqual(await verify(folder),result);
    if (options.target) assert.deepEqual(result.handoff.order,['front','right']);
    else assert.equal(result.handoff,null);
  }
});

test('Invalid manifest registration and file role changes stop before publication', async t=>{
  const dir = workspace(t);
  for (const [mutate,message] of [
    [m=>m.preset='other', /preset/],
    [m=>m.sourceId='invalid', /ID/],
    [m=>m.parts[0].name='../external', /part/],
    [m=>m.parts[0].material=1, /outside/],
    [m=>m.materials[0].color='#000000', /color/],
    [m=>m.materials[0].metal=10, /material/],
    [m=>m.frame.worldFromFrame[0]=5, /transform/],
    [m=>m.frame.frameFromWorld[12]++, /transform/],
    [m=>m.frame.margin=0, /margin/],
    [m=>m.views[0].right[0]=1, /registration/],
    [m=>m.views[1].origin[0]++, /registration/],
    [m=>m.views[1].ppu++, /registration/],
    [m=>m.views[1].id='front', /duplicate/],
    [m=>m.views[1].projection='perspective', /registration/],
    [m=>m.views[1].width++, /registration/],
    [m=>m.settings.height=4097, /dimensions/],
    [m=>m.settings.target='other', /target/],
    [m=>m.settings.inputViews.reverse(), /order/],
    [m=>m.settings.transparent=false, /passes/],
    [m=>m.lighting.studio.color='#ffffff', /studio/],
    [m=>m.companions[1].forward.fill(0), /perspective/],
    [m=>m.companions[0].origin[2]++, /hero/],
    [m=>m.measurements[1].pixels=0, /empty/],
    [m=>m.measurements[1].rectangle[1]=12, /clipped/],
    [m=>m.handoff.inputs.right='top-beauty.png', /mapping/],
    [m=>m.handoff.inputs.right='right-clay.png', /mapping/],
    [m=>m.handoff.order.reverse(), /order/],
    [m=>m.handoff.inputs=Object.fromEntries(Object.entries(m.handoff.inputs).reverse()), /order/],
    [m=>m.handoff.ready=false, /eligibility/],
    [(_,e)=>e[0].path='../outside.png', /path/],
    [(_,e)=>e[0].role='clay', /role/],
    [(_,e)=>e.push(e[0]), /file/],
    [(_,e)=>e.pop(), /file/],
  ]) {
    const {m,entries} = fixture(full);
    mutate(m,entries);
    await assert.rejects(publish(join(dir,'bad'),m,entries),message);
    assert.deepEqual(fs.readdirSync(dir),[]);
  }
});

test('Payload mismatch rolls back staging and leaves older outputs untouched', async t=>{
  const dir = workspace(t);
  const {m,entries} = fixture(full);
  const old = join(dir,'old');
  const accepted = await publish(old,m,entries);
  for (const [role,data,message] of [
    ['handoff',sidecar(m.handoff).replace('right-beauty.png','top-beauty.png'), /handoff/],
    ['beauty',png(81,80,Buffer.alloc(81*80*3)),/PNG/],
    ['depth',Buffer.alloc(80*80*4-1),/depth/],
    ['alpha',png(80,80,Buffer.alloc(80*80*3)),/PNG/],
  ]) {
    const altered = entries.map(f=>f.role===role ? {...f,data} : f);
    await assert.rejects(publish(join(dir,'attempt'),m,altered),message);
    assert.deepEqual(fs.readdirSync(dir),['old']);
    assert.deepEqual(await verify(old),accepted);
  }
});

test('Verify the metadata binding and independently derive slots even after hashes are updated', async t=>{
  const dir = workspace(t);
  const {m,entries} = fixture(full);
  const out = join(dir,'package');
  const data = await publish(out,m,entries);
  const save = item=>fs.writeFileSync(join(out,'manifest.json'),JSON.stringify(item,null,2)+'\n');
  save({...data,snapshotId:'0'.repeat(64)});
  await assert.rejects(verify(out),/identity/);
  const {packageId,...bad} = structuredClone(data);
  bad.handoff.inputs.right='top-beauty.png';
  save({...bad,packageId:digest(JSON.stringify(bad))});
  await assert.rejects(verify(out),/mapping/);
  save(data);
  const front = join(out,'front-beauty.png');
  fs.appendFileSync(front,'!');
  await assert.rejects(verify(out),/checksum/);
  fs.unlinkSync(front);
  await assert.rejects(verify(out),/unexpected|missing/);
});

test('Coverage verdict counts only selected lateral inputs', async t=>{
  const dir = workspace(t);
  const {m,entries} = fixture({target:'tripo-h35','input-views':'front,left',hero:true});
  m.settings.criticalTop = 'cube';
  const counts = {front:0,left:0,back:0,right:1,top:16,bottom:0};
  m.coverage = {feature:'cube',status:'missing',counts};
  for (const item of m.measurements) item.criticalPixels = counts[item.view];
  const accepted = await publish(join(dir,'occluded'),m,entries);
  assert.equal(accepted.coverage.status,'missing');
  m.coverage.status = 'visible';
  await assert.rejects(publish(join(dir,'invalid'),m,entries), /coverage/);
  m.coverage.counts.left = 32;
  await assert.rejects(publish(join(dir,'invalid'),m,entries), /pixel count/);
  m.measurements[1].criticalPixels = 32;
  await publish(join(dir,'visible'),m,entries);
  m.settings.criticalTop = 'unknown';
  m.coverage = {feature:'unknown',status:'unknown',counts:{}};
  for (const item of m.measurements) item.criticalPixels = null;
  await publish(join(dir,'unknown'),m,entries);
});
