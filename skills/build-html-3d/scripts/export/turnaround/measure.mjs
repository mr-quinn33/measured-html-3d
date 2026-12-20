import { sides } from './profile.mjs';

function fail(view, problem) {
  throw Object.assign(Error('Turnaround ' + view + ': ' + problem), {code:'TURNAROUND_MEASUREMENT'});
}

// Snapshot IDs are dense, with parents preceding their children. A tag on the
// whole prop cannot distinguish its upper surface from its other faces.
function featureIds(scene, feature) {
  if (!feature || feature === 'unknown') return null;
  const group = new Set();
  for (const p of scene.parts)
    if (p.name === feature || group.has(p.parent)) group.add(p.id);
  const ids = scene.draws.filter(d => group.has(d.id)).map(d => d.id);
  return ids.length && ids.length < scene.draws.length ? ids : null;
}

// Decode the actual opaque PNG. Read it back in strips in the capture browser,
// returning only aggregate counters rather than a second full RGBA frame.
async function inspectColor({url, width, height, gray, pad, edges}) {
  const image = new Image();
  image.src = url;
  await image.decode();
  if (image.naturalWidth !== width || image.naturalHeight !== height)
    return {error:'Beauty dimensions disagree with the registered camera.'};
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = Math.min(128,height);
  const ctx = canvas.getContext('2d',{willReadFrequently:true});
  let different = 0, weakEdges = 0, edge = 0;
  for (let row = 0; row < height; row += canvas.height) {
    const rows = Math.min(canvas.height, height-row);
    ctx.clearRect(0,0,width,rows);
    ctx.drawImage(image,0,row,width,rows,0,0,width,rows);
    const rgba = ctx.getImageData(0,0,width,rows).data;
    for (let y = row, j = 0; y < row+rows; y++) {
      const outer = y < pad || y >= height-pad;
      for (let x = 0; x < width; x++, j+=4) {
        if (rgba[j+3] !== 255) return {error:'Beauty must be opaque. Check the studio matte.'};
        const delta = Math.max(Math.abs(rgba[j]-gray), Math.abs(rgba[j+1]-gray), Math.abs(rgba[j+2]-gray));
        if (delta) {
          if (outer || x < pad || x >= width-pad)
            return {error:'Beauty enters the reserved margin. Check the camera and studio background.'};
          different++;
        }
        if (edges[edge] === y*width+x) {
          // Heuristic only. Compare actual display RGB at foreground boundary samples.
          if (delta < 18) weakEdges++;
          edge++;
        }
      }
    }
  }
  // A uniform PNG alone cannot distinguish empty geometry from matching paint.
  // Only in this ambiguous case consult the current frame's resolved GPU alpha.
  if (!different && !window.fixedFrame.coverage().pixels)
    return {error:'Empty WebGL frame. Check visibility and geometry.'};
  return {different,weakEdges};
}

// Call directly after the studio beauty capture for this view.
export async function measureView(page, scene, view, samples, beauty, {margin,background,criticalTop}) {
  const {width,height,id} = view, {part,depth} = samples;
  if (!Number.isInteger(margin) || margin < 1 || part.length !== width*height ||
      depth.length !== part.length || !/^#([0-9a-f]{2})\1\1$/i.test(background))
    fail(id,'Invalid margin, neutral background or sample dimensions.');
  const pad = margin-1; // One pixel of tolerance for edge coverage and floating point rounding.
  const counts = new Uint32Array(scene.parts.length+1);
  // Two bits track whether an ID has covered more than one column and row.
  const first = new Uint32Array(counts.length);
  const spans = new Uint8Array(counts.length);
  const edges = [];
  let pixels = 0, x0 = width, x1 = -1, y0 = height, y1 = -1;
  let boundary = 0, stride = 1;
  for (let y = 0, i = 0; y < height; y++) {
    for (let x = 0; x < width; x++, i++) {
      const p = part[i];
      if (!p && depth[i] === 0) continue;
      if (!p || p >= counts.length || !(depth[i] >= view.near && depth[i] <= view.far))
        fail(id,'Part and depth samples disagree or exceed camera range.');
      if (!counts[p]) first[p] = i;
      else if (spans[p] !== 3) {
        if (x !== first[p]%width) spans[p] |= 1;
        if (y*width > first[p]) spans[p] |= 2;
      }
      counts[p]++;
      pixels++;
      x0 = Math.min(x0,x); x1 = Math.max(x1,x);
      y0 = Math.min(y0,y); y1 = Math.max(y1,y);
      if (part[i-1] && part[i+1] && part[i-width] && part[i+width]) continue;
      // Systematically thin the perimeter sample as it grows, retaining all sides.
      if (boundary++ % stride === 0) edges.push(i);
      if (edges.length === 4096) {
        for (let k = 0; k < 2048; k++) edges[k] = edges[2*k];
        edges.length = 2048;
        stride *= 2;
      }
    }
  }
  if (!pixels) fail(id,'Empty mask. Check the selected geometry, increase size or omit this direction.');
  if (x0 < pad || y0 < pad || x1 >= width-pad || y1 >= height-pad)
    fail(id,'Mask enters the reserved margin. Check the selected bounds and shared frame.');
  const ids = featureIds(scene, criticalTop);
  const criticalPixels = ids ? ids.reduce((sum,i)=>sum+counts[i],0) : null;
  let smallParts = 0, thinParts = 0;
  for (let i = 1; i < counts.length; i++) {
    if (counts[i] && counts[i] < 9) smallParts++;
    else if (counts[i] >= 9 && spans[i] !== 3) thinParts++;
  }
  if (!Buffer.isBuffer(beauty) || beauty.length < 33 ||
      beauty.subarray(0,8).toString('hex') !== '89504e470d0a1a0a' ||
      beauty.readUInt32BE(16) !== width || beauty.readUInt32BE(20) !== height)
    fail(id,'Beauty dimensions disagree with the registered camera.');
  const result = await page.evaluate(inspectColor, {
    url:'data:image/png;base64,' + beauty.toString('base64'),
    width,height,gray:parseInt(background.slice(1,3),16),pad,edges,
  });
  if (result.error) fail(id,result.error);
  return {view:id,pixels,rectangle:[x0,y0,x1,y1],criticalPixels,smallParts,thinParts,
    edgeSamples:edges.length, weakEdges:result.weakEdges, nonMattePixels:result.different};
}

export function summarize(scene, measurements, {criticalTop = null, inputViews = []}) {
  const warnings = [];
  const coverage = {status:'unrequested',feature:criticalTop,counts:{}};
  if (criticalTop !== null) {
    const allowed = inputViews.length ? inputViews : sides;
    const lateral = measurements.filter(m => allowed.includes(m.view));
    if (criticalTop === 'unknown' || !lateral.length || measurements.some(m => !Number.isInteger(m.criticalPixels))) {
      coverage.status = 'unknown';
      warnings.push('Upper detail coverage is unknown. Inspect the top and oblique views or tag a separate part.');
    } else {
      coverage.counts = Object.fromEntries(measurements.map(m => [m.view,m.criticalPixels]));
      const largest = Math.max(...lateral.map(m=>m.criticalPixels));
      coverage.status = largest > 0 ? 'visible' : 'missing';
      if (!largest)
        warnings.push('Upper detail has no part-ID pixels in the selected sides. Inspect the top and high three-quarter image. Preserve source geometry for precise work.');
      else if (largest < 9)
        warnings.push('Upper detail occupies fewer than nine pixels in each selected side. Check it at full size.');
      else if (coverage.counts.top > 10*largest)
        warnings.push('The tagged part shows more than ten times as many pixels from above as on any selected side. Inspect the top to judge its shape.');
    }
  }
  function warnFor(test, message) {
    const ids = measurements.filter(test).map(m=>m.view);
    if (ids.length) warnings.push(message + ' (' + ids.join(', ') + ').');
  }
  warnFor(m=>m.weakEdges*3 >= m.edgeSamples, 'Weak silhouette contrast. Try a light or dark backdrop');
  warnFor(m=>m.smallParts, 'Some visible parts cover fewer than nine pixels. Check detail at full size');
  warnFor(({rectangle:[a,b,c,d],thinParts})=>thinParts || Math.min(c-a,d-b)<2,
    'Very thin projection. Check thickness and shared framing against clay');
  warnFor(({pixels,rectangle:[a,b,c,d]})=>pixels < .01*(c-a+1)*(d-b+1),
    'Sparse silhouette. Inspect the framing for distant geometry or thin parts');
  if (scene.materials.some(m=>m.metal >= .55 || m.roughness < .15 || m.emit > 0))
    warnings.push('Reflective or emissive surfaces can obscure form. Compare the clay pass.');
  if (scene.draws.some(d=>d.mesh.open))
    warnings.push('Open surfaces may lack thickness or backs. Inspect the opposite view and clay pass.');
  return {coverage,warnings};
}
