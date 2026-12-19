import test from 'node:test';
import assert from 'node:assert/strict';
import { writeFileSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { load, resource } from '../../../skills/build-html-3d/scripts/source.mjs';
import { withBrowser } from '../../../skills/build-html-3d/scripts/export/capture.mjs';
import { snapshot } from '../../../skills/build-html-3d/scripts/export/pose.mjs';
import { views } from '../../../skills/build-html-3d/scripts/export/views.mjs';
import { lines } from '../../../skills/build-html-3d/scripts/export/lines.mjs';
import { sheet } from '../../../skills/build-html-3d/scripts/export/sheet.mjs';

const ruler = snapshot(readFileSync(new URL('../../fixtures/measure/ruler.js',import.meta.url),'utf8'));
const pairs = [
  {a:[0,0,0],b:[5,0,0],label:'First mark'},
  {a:[0,0,0],b:[3,2,1],label:'Diagonal <test> & proof'},
];

const fanPairs = JSON.parse(resource('assets/examples/fan-dimensions.json'));
test('fan callouts correspond to the deck, clevis pin and outer front hoop', () => {
  const s = load(resource('assets/examples/fan.js'));
  const [rise, span] = fanPairs;
  const pin = [...s.point('pivot1')].map((n,i) => (n+s.point('pivot-1')[i])/2);
  assert.deepEqual(rise.b,pin);
  assert.deepEqual(rise.a,[pin[0],pin[1],s.bounds('base-shell').hi[2]]);
  const [,y,z] = s.point('edge1');
  assert.deepEqual(span.a,[s.bounds('edge1').lo[0],y,z]);
  assert.deepEqual(span.b,[s.bounds('edge1').hi[0],y,z]);
});

test('invalid or crowded measurements fail clearly',async()=>{
  const v = views(ruler.bounds);
  for (const options of [{units:'ft'}, {pairs:Array(7).fill(pairs[0])},
    {pairs:[{...pairs[0],a:[-1,0,0]}]}]) {
    await assert.rejects(sheet(null,ruler,v,['','',''],options), /units|pairs|points/);
  }
});

test('A3 fan, narrow and wide inputs, authored measurements and print sizing',async()=>{
  await withBrowser({},async page=>{
    const dir = process.env.SHEET_EVIDENCE;
    async function render(name,model,layout,options) {
      const v = views(model.bounds,layout);
      const drawings = v.map(camera=>lines(model,camera));
      const entries = await sheet(page,model,v,drawings,options);
      const [{data:svg},{data:png}] = entries;
      assert.equal(png.readUInt32BE(16),3360);
      assert.equal(png.readUInt32BE(20),2376);
      assert.equal(png.toString('ascii',37,41),'pHYs');
      assert.equal(png.readUInt32BE(41),8000);
      assert.equal(png.readUInt32BE(45),8000);
      assert.equal(png[49],1);
      const save = (path,data)=>{
        if (dir) writeFileSync(join(dir,name+'-'+path),data,{flag:'wx'});
      };
      for (const entry of entries) save(entry.path,entry.data);
      await page.setContent('<style>body{margin:0}svg{display:block}</style>'+svg);
      const clipped = await page.evaluate(()=>{
        const box = document.querySelector('svg').getBoundingClientRect();
        return [...document.querySelectorAll('text')].filter(t=>{
          const r = t.getBoundingClientRect();
          return r.left<box.left || r.right>box.right || r.top<box.top || r.bottom>box.bottom;
        }).map(t=>t.textContent);
      });
      assert.deepEqual(clipped,[]);
      const layoutCheck = await page.evaluate(() => {
        const tags = [...document.querySelectorAll('text[fill="white"]')];
        const rows = tags.map(t=>t.getBoundingClientRect());
        const overlaps = rows.some((a,i) => rows.slice(i+1).some(b =>
          a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom));
        return { overlaps, order:tags.map(t=>t.textContent).join('') };
      });
      assert.equal(layoutCheck.overlaps,false);
      if (name==='fan') assert.equal(layoutCheck.order,'ABBABA'); // keys follow the projected endpoints
      const pdf = await page.pdf({preferCSSPageSize:true,printBackground:true});
      const pages = [...pdf.toString('latin1').matchAll(/\/MediaBox\s*\[0 0 ([\d.]+) ([\d.]+)\]/g)];
      assert.equal(pages.length,1);
      assert.ok(Math.abs(Number(pages[0][1])*25.4/72-420)<1);
      assert.ok(Math.abs(Number(pages[0][2])*25.4/72-297)<1);
      save('sheet.pdf',pdf);
      return svg;
    }
    const fan = snapshot(resource('assets/examples/fan.js'));
    const drawing = await render('fan',fan,{}, {title:'Zephyr   /   Desk fan',pairs:fanPairs});
    for (const n of [137.4,230.58,234.6,176.056,321.6])
      assert.ok(drawing.includes('>'+n+' mm</text>'));
    assert.ok(drawing.includes('RIGHT +Y    /    UP +Z'));
    for (const [units,extent,d1,d2] of [['mm',200,50,37.417],['cm',20,5,3.742],['m',0.2,0.05,0.037]]) {
      const layout = units==='mm' ? {width:220,height:850} :
        {width:850,height:220,ids:['front','top','right','left','bottom','back']};
      const svg = await render(units,ruler,layout,{units,pairs:[...pairs,...pairs,...pairs]});
      for (const n of [extent,d1,d2]) assert.ok(svg.includes('>'+n+' '+units+'</text>'));
      assert.ok(svg.includes('Diagonal &lt;test&gt; &amp; proof'));
    }
  });
});
