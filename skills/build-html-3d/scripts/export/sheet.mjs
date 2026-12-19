import { chunk } from './png.mjs';
import { project } from './views.mjs';

const ink = '#183043', teal = '#00706d', red = '#b03e13', grid = '#b7c9cb';
const esc = s => s.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
const rule = (x,y,X,Y,color=grid) =>
  `<path d="M${x} ${y}L${X} ${Y}" stroke="${color}" fill="none"/>`;
const rect = (x,y,w,h,color) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${color}"/>`;
const text = (x,y,value,size=16,color=ink,anchor='start',weight=500,max=Infinity) => {
  const s = String(value);
  const estimated = [...s].reduce((n,c) => n + (/[a-z0-9 .]/.test(c) ? .66 : 1),0);
  const fit = estimated * size > max ? ` textLength="${max}" lengthAdjust="spacingAndGlyphs"` : '';
  return `<text x="${x}" y="${y}" font-size="${size}" font-weight="${weight}" fill="${color}" text-anchor="${anchor}"${fit}>${esc(s)}</text>`;
};
function label(s, limit) {
  if (typeof s !== 'string' || !s.trim() || [...s].length > limit || /[\x00-\x1f\ufffe\uffff]/u.test(s))
    throw Error('Expected a single-line label up to ' + limit + ' characters');
  return s;
}

// A dimension in local horizontal coordinates, with the measured edge above.
// Outside arrows leave the endpoints distinct on narrow features.
function dimension(length, value) {
  const a = length / 2, outside = length < 42, sign = outside ? -1 : 1;
  let out = rule(-a-14,0,a+14,0,teal);
  for (const d of [-1,1]) {
    const x = d*a, base = x-d*sign*10;
    out += rule(x,-19,x,6,teal) + `<path d="M${x} 0L${base} -3V3Z" fill="${teal}"/>`;
  }
  return out + text(0,22,value,16,teal,'middle',700,245);
}

export function sheetOptions(bounds, { units='mm', pairs=[], title='Measured HTML 3D' }) {
  if (!['mm','cm','m'].includes(units)) throw Error('Invalid sheet units');
  if (!Array.isArray(pairs) || pairs.length > 6) throw Error('Supply at most six point pairs');
  const measures = pairs.map(pair => {
    const { a, b, label: name } = pair ?? {};
    for (const p of [a,b]) {
      if (!Array.isArray(p) || p.length !== 3 ||
          !p.every((v,k) => Number.isFinite(v) && v >= bounds.min[k]-1e-6 && v <= bounds.max[k]+1e-6)) {
        throw Error('Expected XYZ points inside the scene bounds');
      }
    }
    return { a, b, label:label(name,28) };
  });
  return { units, pairs:measures, title:label(title,64) };
}

function prepare(snapshot, views, svgs, options) {
  const { units, pairs, title } = sheetOptions(snapshot.bounds, options);
  const unit = new Map([['mm',1],['cm',10],['m',1000]]).get(units);
  if (!views.length || svgs.length !== views.length) throw Error('Invalid sheet views');
  const { min, max } = snapshot.bounds;
  const size = max.map((v,i) => v-min[i]), mm = snapshot.metresPerUnit*1000;
  const format = x => {
    const n = x * mm / unit;
    return (n > 0 && n < .001 ? Number(n.toPrecision(4)) : Number(n.toFixed(3))) + ' ' + units;
  };
  const measure = pairs.map(({a,b,label:name},i) => ({
    a, b, name, code:'ABCDEF'[i],
    length:format(Math.hypot(...a.map((v,k) => v-b[k])))
  }));
  const columns = Math.ceil((views.length+1)/2), w = 1600/columns, h = 490;
  const ids = views.map(v=>v.id);
  const standard = ids.length === 3 && ['top','front','right'].every(id=>ids.includes(id));
  const order = standard ? ['top',null,'front','right'] : [...ids,null];
  const span = axis => Math.abs(axis.reduce((s,x,i)=>s+x*size[i],0));
  // Four drawing coordinates per printed mm. Round the named ratio inward.
  const fit = Math.min(...views.flatMap(v=>[(w-166)/span(v.right),(h-134)/span(v.up)]))/(4*mm);
  const steps = Math.max(fit,1/fit), place = 10**(Math.floor(Math.log10(steps))-1);
  const ratio = Number(((fit>=1 ? Math.floor : Math.ceil)(steps/place)*place).toPrecision(3));
  const scale = fit>=1 ? ratio : 1/ratio, ppu = scale*mm*4;
  const caption = fit>=1 ? ratio+' : 1' : '1 : '+ratio;
  let out = `<svg xmlns="http://www.w3.org/2000/svg" width="420mm" height="297mm" viewBox="0 0 1680 1188" font-family="Arial, sans-serif">
    <style>@page { size: 420mm 297mm; margin: 0; }</style>`;
  out += rect(0,0,1680,1188,'#ffffff') + rect(40,36,7,55,teal);
  out += text(64,49,'MEASURED HTML 3D     /     ORTHOGRAPHIC STUDY',14,teal,'start',700);
  out += text(64,91,title,35,ink,'start',700,1060);
  out += text(1640,52,'A3    /    ACTUAL SIZE    /    SCALE  '+caption,19,ink,'end',700);
  out += text(1640,87,`POSE   ${snapshot.pose.time} s      /      ${views.length} VIEWS      /      ${units}`,16,teal,'end');
  out += `<g transform="translate(40 116)">`;
  for (let i=0;i<=columns;i++) out += rule(i*w,0,i*w,2*h);
  for (let i=0;i<=2;i++) out += rule(0,i*h,1600,i*h);
  order.forEach((id,index)=>{
    const x = index%columns*w, y = Math.floor(index/columns)*h;
    out += `<g transform="translate(${x} ${y})">`;
    if (!id) {
      const w = standard ? 800 : 1600-x;
      out += rect(1,1,w-2,h-2,'#eff6f5');
      out += text(25,35,'01    /    OVERALL SIZE',16,teal,'start',700);
      size.forEach((v,i)=>{
        out += text(25,73+i*31,['Width   X','Depth   Y','Height   Z'][i],18);
        out += text(w-25,73+i*31,format(v),20,ink,'end',700,185);
      });
      out += rule(25,159,w-25,159);
      out += text(25,193,'02    /    TRUE DISTANCES',16,red,'start',700);
      measure.forEach(({code,name,length},i)=>{
        const row = 228+i*33;
        out += text(25,row,code,17,red,'start',700);
        out += text(51,row,name,16,ink,'start',500,w-207);
        out += text(w-25,row,length,16,ink,'end',700,119);
      });
      if (!measure.length) out += text(25,230,'No point pairs specified',16);
      out += rule(25,420,w-25,420);
      out += rule(25,450,53,450,ink)+text(62,455,'Edges',15);
      out += rule(137,450,165,450,teal)+text(174,455,'Extents',15);
      out += rule(252,450,280,450,red)+text(289,455,'Pairs',15);
    } else {
      const i = ids.indexOf(id), v = views[i], cx = w/2-19, cy = h/2-5;
      const wide = span(v.right)*ppu, tall = span(v.up)*ppu, k = ppu/v.ppu;
      out += text(20,29,'0'+(i+1)+'    /    '+id.toUpperCase(),16,teal,'start',700);
      const axis = vector => {
        const j = vector.findIndex(c => c !== 0);
        return (vector[j] < 0 ? '−' : '+') + 'XYZ'[j];
      };
      out += text(w-20,29,'RIGHT '+axis(v.right)+'    /    UP '+axis(v.up),14,ink,'end',500);
      out += `<g transform="translate(${cx} ${cy})">`;
      // Inline the trusted line groups with a constant printed stroke width.
      const paths = svgs[i].slice(svgs[i].indexOf('>')+1,svgs[i].lastIndexOf('</svg>'));
      out += `<g stroke-width="${1.05/k}" transform="scale(${k}) translate(${-v.width/2} ${-v.height/2})">${paths}</g>`;
      out += `<g transform="translate(0 ${tall/2+25})">${dimension(wide,format(span(v.right)))}</g>`;
      out += `<g transform="translate(${wide/2+25} 0) rotate(-90)">${dimension(tall,format(span(v.up)))}</g>`;
      const xy = p => {
        const [u,t] = project(v,p);
        return [(u-v.width/2)*k,(t-v.height/2)*k];
      };
      // Keep the key from the legend, but align each tag to its own
      // projection. Space out collisions and keep the whole stack on paper.
      const tags = measure.map(({a,b,code}) => {
        const [x1,y1] = xy(a), [x2,y2] = xy(b);
        const horizontal = Math.abs(x1-x2)>Math.abs(y1-y2);
        const left = x1<x2;
        const x = horizontal ? (left ? x1 : x2) : (x1+x2)/2;
        const y = horizontal ? (left ? y1 : y2) : (y1+y2)/2;
        return {x1,y1,x2,y2,x,y,code};
      }).sort((a,b) => a.y-b.y);
      let next = 58-cy;
      for (const tag of tags) {
        tag.row = Math.max(next,tag.y);
        next = tag.row+34;
      }
      next = h-34-cy;
      for (let j=tags.length-1; j>=0; j--) {
        tags[j].row = Math.min(next,tags[j].row);
        next = tags[j].row-34;
      }
      for (const {x1,y1,x2,y2,x,y,code,row} of tags) {
        const X = 22-cx;
        out += '<g stroke-width="3">'+rule(X,row,x,y,'white')+'</g>';
        out += rule(X,row,x,y,red);
        out += '<g stroke-width="2.5">'+rule(x1,y1,x2,y2,red)+'</g>';
        for (const [u,t] of [[x1,y1],[x2,y2]])
          out += `<circle cx="${u}" cy="${t}" r="4" fill="${red}" stroke="white"/>`;
        out += rect(X-11,row-11,22,22,red)+text(X,row+5,code,15,'white','middle',700);
      }
      out += '</g>';
    }
    out += '</g>';
  });
  const bar = 10**Math.floor(Math.log10(280/ppu));
  const length = bar * (ppu*bar <= 56 ? 5 : ppu*bar <= 140 ? 2 : 1);
  out += '</g>'+text(40,1141,'PRINT AT 100%     /     420 × 297 mm',16,ink,'start',700);
  out += text(840,1141,'Z UP     /     SHARED SCALE',16,teal,'middle',700);
  for (let i=0;i<4;i++) out += rect(1640-(4-i)*length*ppu/4,1126,length*ppu/4,13,i%2?ink:teal);
  out += text(1627-length*ppu,1139,format(length),16,ink,'end',700);
  return out+'</svg>';
}

export async function sheet(page,snapshot,views,svgs,options={}) {
  const svg = prepare(snapshot,views,svgs,options);
  const data = await page.evaluate(async source=>{
    const url = URL.createObjectURL(new Blob([source],{type:'image/svg+xml'}));
    try {
      const image = new Image();
      image.src = url;
      await image.decode();
      const canvas = document.createElement('canvas');
      canvas.width = 3360;
      canvas.height = 2376;
      canvas.getContext('2d').drawImage(image,0,0,3360,2376);
      return canvas.toDataURL('image/png');
    } finally {
      URL.revokeObjectURL(url);
    }
  },svg);
  // Replace the browser's default print density. Eight pixels per mm.
  const png = Buffer.from(data.split(',')[1],'base64');
  const density = Buffer.alloc(9);
  density.writeUInt32BE(8000);
  density.writeUInt32BE(8000,4);
  density[8] = 1;
  const blocks = [png.subarray(0,33),chunk('pHYs',density)];
  for (let i=33;i<png.length;) {
    const end = i + png.readUInt32BE(i) + 12;
    if (png.toString('ascii',i+4,i+8)!=='pHYs') blocks.push(png.subarray(i,end));
    i = end;
  }

  return [
    { role:'sheet',view:null,path:'sheet.svg',data:svg },
    { role:'sheet',view:null,path:'sheet.png',data:Buffer.concat(blocks) },
  ];
}
