import assert from 'node:assert/strict';
import test from 'node:test';
import { capture, withBrowser } from '../../../skills/build-html-3d/scripts/export/capture.mjs';
import { png } from '../../../skills/build-html-3d/scripts/export/png.mjs';
import { raster } from '../../../skills/build-html-3d/scripts/export/raster.mjs';
import { measureView, summarize } from '../../../skills/build-html-3d/scripts/export/turnaround/measure.mjs';
import { planTurnaround } from '../../../skills/build-html-3d/scripts/export/turnaround/request.mjs';
import { basin, chest, shallow, symmetric, tall, wide } from './fixtures/index.mjs';

function plan(source, options = {}) {
  const {scene,metadata:m} = planTurnaround(source, {size:'192x192', ...options});
  const {criticalTop,inputViews} = m.settings;
  const studio = m.lighting.studio;
  const settings = {margin:m.frame.margin, background:studio.color, criticalTop, inputViews};
  const render = async (page,v) => {
    const samples = raster(scene,v);
    const beauty = await capture(page, scene, v, {studio});
    return measureView(page, scene, v, samples, beauty, settings);
  };
  return {scene,views:m.views,settings,studio,render};
}

test('Reject empty, cropped or mismatched ID and depth samples before color readback', async () => {
  const {scene,views:[view],settings} = plan(symmetric);
  const samples = raster(scene, view);
  const read = () => measureView(null,scene,view,samples,null,settings);
  const i = (settings.margin-2)*view.width + 60;
  samples.part[i] = 1;
  await assert.rejects(read,/Part and depth/);
  samples.depth[i] = view.near;
  await assert.rejects(read,/Mask enters/);
  samples.part.fill(0);
  samples.depth.fill(0);
  await assert.rejects(read,/Empty mask/);
});

const browser = {skip:process.env.HTML3D_CLI_BROWSER !== '1'};
test('Only measured lateral evidence counts for a critical upper feature', browser, () =>
  withBrowser({},async page => {
    const bowl = plan(basin,{part:'basin',target:'tripo-h35','critical-top':'inlay'});
    const results = [];
    for (const v of bowl.views) results.push(await bowl.render(page,v));
    const {coverage,warnings} = summarize(bowl.scene,results,bowl.settings);
    assert.equal(coverage.status,'missing');
    assert(coverage.counts.top>1000);
    assert.deepEqual(results.filter(m=>m.criticalPixels).map(m=>m.view),['top']);
    assert.match(warnings.join(' '),/Upper detail/);
    assert.equal(summarize(bowl.scene,[results[4]],{criticalTop:'inlay'}).coverage.status,'unknown');

    const key = plan(chest,{part:'chest',front:'local','critical-top':'footLB'});
    const feet = [];
    for (const v of key.views) feet.push(await key.render(page,v));
    const selected = summarize(key.scene,feet,key.settings);
    assert.equal(selected.coverage.status,'visible');
    assert.deepEqual(selected.coverage.counts, {front:0,left:76,back:77,right:0,top:0,bottom:127});
    assert.match(selected.warnings.join(' '),/Reflective/);
    const reduced = summarize(key.scene,feet,{criticalTop:'footLB',inputViews:['front','right']});
    assert.equal(reduced.coverage.status,'missing');
    assert.equal(summarize(key.scene,feet.filter(m=>m.view==='top'),
      {criticalTop:'footLB'}).coverage.status,'unknown');
    assert.match(reduced.warnings.join(' '),/nine pixels/);
  }));

test('Small, thin and strongly foreshortened features prompt review without rejecting the image', browser, () =>
  withBrowser({},async page => {
    const tool = plan(`
      s.group('tile',{at:[0,0,0]},()=>{
        s.box('block',[0,0,0],[10,10,2],'#356781');
        s.box('badge',[0,0,1.1],[6,6,.2],'#efdd33');
      });
    `,{part:'tile','critical-top':'badge'});
    const samples = [];
    for (const v of tool.views) samples.push(await tool.render(page,v));
    const report = summarize(tool.scene,samples,tool.settings);
    assert.equal(report.coverage.status,'visible');
    assert.match(report.warnings.join(' '),/above/);
    const stripe = plan(`
      s.group('striped',{},()=>{
        s.box('base',[0,0,0],[10,2,4],'#112233');
        s.box('line',[.035,-1.1,0],[.06,.2,2],'#ffeedd');
      });
    `,{part:'striped','critical-top':'unknown'});
    const thin = await stripe.render(page,stripe.views[0]);
    assert.equal(thin.thinParts,1);
    const summary = summarize(stripe.scene,[thin],stripe.settings);
    assert.equal(summary.coverage.status,'unknown');
    assert.match(summary.warnings.join(' '),/thin projection/);
  }));

test('Honor natural proportions, matching paint and unsegmented geometry', browser, () =>
  withBrowser({},async page => {
    for (const body of [wide,tall,shallow,symmetric]) {
      const item = plan(body,{background:'dark'});
      const results = [];
      for (const v of item.views) results.push(await item.render(page,v));
      assert.equal(summarize(item.scene,results,item.settings).coverage.status,'unrequested');
      for (const m of results) {
        assert(m.pixels>0 && m.edgeSamples>0 && m.nonMattePixels>0);
        assert(m.rectangle.every(n=>n>=23 && n<=168));
      }
      if (body===symmetric) assert.equal(new Set(results.map(m=>m.pixels)).size,1);
    }
    const {scene,views:[v],settings,studio} = plan(symmetric,{'critical-top':'symmetric'});
    const samples = raster(scene,v);
    const normal = await capture(page,scene,v,{studio});
    const visible = await measureView(page,scene,v,samples,normal,settings);
    assert.equal(visible.weakEdges,0);
    assert.equal(visible.criticalPixels,null);
    const rgb = Buffer.alloc(v.width*v.height*3,128);
    const read = () => measureView(page,scene,v,samples,png(v.width,v.height,rgb),settings);
    // Controlled low contrast at just the outline. The interior is bright.
    for (let i=0; i<samples.part.length; i++) {
      if (samples.part[i]) {
        const edge = [i-1,i+1,i-v.width,i+v.width].some(j=>!samples.part[j]);
        rgb.fill(edge?132:245,i*3,i*3+3);
      }
    }
    const faint = await read();
    assert.equal(faint.weakEdges,faint.edgeSamples);
    assert.equal(faint.nonMattePixels,faint.pixels);
    rgb.fill(128);
    const matching = await read();
    assert.equal(matching.weakEdges,matching.edgeSamples);
    const {coverage,warnings} = summarize(scene,[matching],settings);
    assert.deepEqual(coverage,{feature:'symmetric',status:'unknown',counts:{}});
    assert.match(warnings.join(' '),/contrast/);
    rgb[3*(settings.margin-1+100*v.width)] = 0;
    await read(); // One pixel of tolerance for the antialiased fringe.
    rgb[3*(settings.margin-2+100*v.width)] = 0;
    await assert.rejects(read,/Beauty enters/);
    const alpha = await capture(page,scene,v,{studio,transparent:true});
    await assert.rejects(measureView(page,scene,v,samples,alpha,settings),/opaque/);
  }));
