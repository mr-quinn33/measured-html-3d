// Independent readback of the trusted generated examples. No exporter imports.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { pixels } from '../../export/views/png.mjs';
import { chestTruth } from './fixtures/index.mjs';

const root = process.argv[2];
assert(root,'Supply the output directory from acceptance.mjs');
const read = (name,file) => readFileSync(join(root,name,file));
const manifest = name => JSON.parse(read(name,'manifest.json'));
const dot = (a,b) => a.reduce((v,x,i)=>v+x*b[i],0);
const delta = (a,b) => a.map((x,i)=>x-b[i]);
const near = (a,b,tol=chestTruth.dimensionTolerance) =>
  assert(Math.abs(a-b)<=tol, a+' differs from '+b);
const vector = (a,b) => a.forEach((n,i)=>near(n,b[i]));
const ids = ['front','left','back','right','top','bottom'];

// The chest's +90 degree parent sends local +X to world +Y, local +Y to world -X.
// Rows give screen right, screen up and the inward optical axis in world space.
const axes = {
  front: [[0,1,0],[0,0,1],[-1,0,0]],
  left: [[1,0,0],[0,0,1],[0,1,0]],
  back: [[0,-1,0],[0,0,1],[1,0,0]],
  right: [[-1,0,0],[0,0,1],[0,-1,0]],
  top: [[0,1,0],[-1,0,0],[0,0,-1]],
  bottom: [[0,1,0],[1,0,0],[0,0,1]],
};
const picture = (name,id,pass,size,n=3) => {
  const buffer = read(name,id+'-'+pass+'.png');
  if (pass==='beauty') assert(buffer.includes(Buffer.from('sRGB')) || buffer.includes(Buffer.from('iCCP')));
  return pixels(buffer,size,size,n);
};
const margin = n => Math.max(24,Math.ceil(n*.06));
const rgb24 = (p,j) => p[j]+256*p[j+1]+65536*p[j+2];

function checkBounds(mask,size,dimensions) {
  let x0=size,y0=size,x1=-1,y1=-1;
  for(let i=0;i<size*size;i++) {
    if (!mask[3*i]) continue;
    const x=i%size, y=Math.floor(i/size);
    x0=Math.min(x0,x); x1=Math.max(x1,x);
    y0=Math.min(y0,y); y1=Math.max(y1,y);
  }
  const rect=[x0,y0,x1,y1];
  assert(x0<=x1 && y0<=y1 && rect.every(c=>c>=margin(size)-1 && c<=size-margin(size)));
  if (dimensions) {
    const [w,h]=dimensions;
    near(x1+1-x0,w,1);
    near(y1+1-y0,h,1);
    near(x1+1+x0,size,1);
    near(y1+1+y0,size,1);
  }
  return rect;
}

function verifyChest(name) {
  const m=manifest(name), closed=name==='closed';
  const size=m.settings.width;
  assert.deepEqual(m.views.map(v=>v.id),ids);
  assert.equal(m.metresPerUnit,.01);
  assert.equal(m.pose.time,closed?0:.5);
  assert.equal(m.pose.part,'chest');
  const parts=new Map(m.parts.map(p=>[p.id,p]));
  const part=label=>m.parts.find(p=>p.name===label);
  assert(!part('floor') && !part('helper') && !part('marker'));
  for (const foot of ['RF','RB','LF','LB']) near(part('foot'+foot).pivot[2],0);
  vector(part('lid').pivot,chestTruth.hinge);
  const theta=(closed?0:80)*Math.PI/180;
  const latch=[8.25+22.05*Math.cos(theta)+.45*Math.sin(theta),2.8,
    15.25+22.05*Math.sin(theta)-.45*Math.cos(theta)];
  vector(part('latchStud').pivot,latch);
  // The longest dimension remains 38 cm when the lid rises.
  const scale=(size-2*margin(size))/38;
  if (closed) vector(m.frame.center,chestTruth.center);
  // The player camera is fixed in the level, even while the lid moves.
  const play=m.companions.find(c=>c.id==='player');
  assert.equal(play.viewId,'play');
  assert.equal(play.projection,'perspective');
  assert.equal(play.width,size);
  assert.equal(play.height,Math.round(size/1.08));
  vector(play.origin.map((x,i)=>x+100*play.forward[i]),[19,-5,15.7]);
  const baselines=[];
  const pad=margin(size)-1;
  for (const v of m.views) {
    const {id}=v, [right,up,forward]=axes[id];
    assert.equal(v.width,size); assert.equal(v.height,size);
    vector(v.right,right); vector(v.up,up); vector(v.forward,forward);
    near(v.ppu,scale);
    const image=(pass,c)=>picture(name,id,pass,size,c);
    const beauty=image('beauty',4), alpha=image('alpha',4), mask=image('mask');
    const depth=read(name,id+'-depth.f32'), preview=image('depth-preview'), normals=image('normals');
    const pid=image('part'), mid=image('material');
    const shape={front:[38,20],left:[23,20],back:[38,20],right:[23,20],top:[38,23],bottom:[38,23]};
    const rect=checkBounds(mask,size,closed && shape[id].map(x=>x*scale));
    assert.deepEqual(rect,m.measurements.find(x=>x.view===id).rectangle);
    if (ids.indexOf(id)<4) baselines.push(rect[3]);
    const [label,world]=chestTruth.landmarks[id];
    const marker=part(label).id;
    let sumX=0,sumY=0,hits=0,inside=0,fringe=0,blendDelta=0;
    const offsets=[-size-1,-size,-size+1,-1,1,size-1,size,size+1];
    for(let i=0;i<size*size;i++) {
      const j=3*i,k=4*i,covered=mask[j]===255,a=alpha[k+3];
      const object=rgb24(pid,j),material=rgb24(mid,j),z=depth.readFloatLE(k);
      if (beauty[k+3]!==255 || mask[j]!==mask[j+1] || mask[j]!==mask[j+2])
        assert.fail(id+' nonopaque matte or invalid mask');
      if (a && (i%size<pad || i%size>=size-pad || i<size*pad || i>=size*(size-pad)))
        assert.fail(id+' color silhouette clipped');
      // A center sample may differ from partial edge coverage by one pixel.
      if ((a>0)!==covered) {
        fringe++;
        assert(offsets.some(o=>covered ? alpha[4*(i+o)+3]>0 : mask[3*(i+o)]===255),
          id+' isolated GPU/mask disagreement at '+i);
      }
      for(let ch=0;ch<3;ch++) {
        const composite=128+(alpha[k+ch]-128)*a/255;
        blendDelta=Math.max(blendDelta,Math.abs(beauty[k+ch]-composite));
        if (!a && beauty[k+ch]!==128) assert.fail(id+' background is not uniform gray');
      }
      if (!covered) {
        if(mask[j] || object || material || z || rgb24(normals,j) || rgb24(preview,j))
          assert.fail(id+' nonzero invalid sample');
        continue;
      }
      inside++;
      if (parts.get(object)?.material!==material || !material || !(z>=v.near && z<=v.far))
        assert.fail(id+' mismatched part, material or depth');
      const value=1+Math.round(254*(v.far-z)/(v.far-v.near));
      if (Math.abs(preview[j]-value)>1 || !preview[j] || preview[j]!==preview[j+1] || preview[j]!==preview[j+2])
        assert.fail(id+' incorrect depth preview');
      const length2=(normals[j]-127.5)**2+(normals[j+1]-127.5)**2+(normals[j+2]-127.5)**2;
      if (Math.abs(Math.sqrt(length2)-127.5)>1) assert.fail(id+' unnormalized normal');
      if (marker===object) {sumX+=i%size+.5;sumY+=Math.floor(i/size)+.5;hits++;}
    }
    assert(inside>0 && fringe<inside*.035 && blendDelta<=2);
    const data={name,id,rect,inside,fringe,blendDelta};
    if (closed) {
      const d=delta(world,chestTruth.center);
      const x=size/2+scale*dot(right,d),y=size/2-scale*dot(up,d);
      const i=Math.floor(y)*size+Math.floor(x);
      const error=Math.hypot(x-sumX/hits,y-sumY/hits);
      assert(hits && error<=chestTruth.pixelTolerance,label+' centroid error '+error);
      assert.equal(rgb24(pid,3*i),marker);
      const expectedDepth=Math.hypot(...chestTruth.size)+dot(d,forward);
      near(depth.readFloatLE(4*i),expectedDepth,1e-5);
      const normal=[0,1,2].map(c=>normals[3*i+c]/127.5-1);
      assert(dot(normal,forward)<-.95);
      const color=Array.from(beauty.subarray(4*i,4*i+3));
      assert(color[0]>color[1] && color[1]>color[2] && color[2]>15);
      const authored=image('authored',4);
      assert.notDeepEqual(authored.subarray(0,3),authored.subarray(-4,-1));
      const clay=image('clay',4);
      assert.equal(clay[4*i],clay[4*i+1]); assert.equal(clay[4*i],clay[4*i+2]);
      Object.assign(data,{label,error,color});
    } else if(id==='top') {
      const x=size/2+7.8*scale, y=size/2+(latch[0]-m.frame.center[0])*scale;
      assert.equal(rgb24(pid,3*(Math.floor(y)*size+Math.floor(x))),part('latchStud').id);
    }
    console.log(JSON.stringify(data));
  }
  assert.equal(new Set(baselines).size,1);
}

verifyChest('closed');
verifyChest('opened');
for (const [name,dims] of Object.entries({wide:[50,12,10],tall:[8,9,48],shallow:[56,14,2],symmetric:[12,12,12]})) {
  const m=manifest(name);
  const size=m.settings.width;
  const ppu=(size-margin(size)*2)/Math.max(...dims);
  const [x,y,z]=dims.map(n=>n*ppu);
  const shapes=[[x,z],[y,z],[x,z],[y,z],[x,y],[x,y]];
  const masks=m.views.map((v,i)=>{
    near(v.ppu,ppu);
    const mask=picture(name,v.id,'mask',size);
    checkBounds(mask,size,shapes[i]);
    return mask;
  });
  assert.equal(masks.length,6);
  if (name==='symmetric') assert(masks.every(b=>b.equals(masks[0])));
}

// The same kit design embedded in a page with an unrelated reference plate
// produces the same composition. This is a same-driver rehearsal.
for (const id of ids.slice(0,4)) {
  const a=picture('sides',id,'beauty',512,4);
  const b=picture('repeat',id,'beauty',512,4);
  let diff=0;
  for(let i=0;i<a.length;i++) diff += Math.abs(a[i]-b[i]);
  assert(diff/a.length<.1, id+' reference-free replay changed');
  console.log('Mean channel difference',id,diff/a.length);
}
const well=manifest('well');
assert.equal(well.coverage.status,'missing');
for(const id of ids.slice(0,4)) assert.equal(well.coverage.counts[id],0);
assert(well.coverage.counts.top>0 && well.coverage.counts.bottom===0);
assert.deepEqual(well.companions.map(c=>c.id),['hero']);
assert.equal(well.companions[0].projection,'perspective');
assert(read('well','review.html').includes('Coverage gap'));
for(const name of ['closed','sides','well']) {
  const h=JSON.parse(read(name,'tripo-h35.json'));
  assert.equal(h.ready,true);
  assert.deepEqual(h.inputs,{front:'front-beauty.png',left:'left-beauty.png',
    back:'back-beauty.png',right:'right-beauty.png'});
  assert.deepEqual(h.order,ids.slice(0,4));
  assert.deepEqual(h,manifest(name).handoff);
}
console.log('Registration, isolation, material, coverage and input checks passed.');
