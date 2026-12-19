// Run generate.mjs first, then pass the same directory to this reader.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { cases, hit, pivot } from '../../fixtures/measure/expected.mjs';
import { pixels } from './png.mjs';

const root = process.argv[2];
const axes = {
  front: [[1,0,0], [0,0,1], [0,1,0]],
  right: [[0,1,0], [0,0,1], [-1,0,0]],
  top: [[1,0,0], [0,1,0], [0,0,-1]],
};
const dot = (a, b) => a.reduce((sum, x, i) => sum + x * b[i], 0);
let rays = 0, maxAngle = 0, maxDepth = 0;
function analytic(name, camera, part, mask, depth, normals, parts) {
  const { id, width, height, ppu, origin, right, up, forward } = camera;
  const step = name === 'rod' ? 1 : 4;
  for (let y = 0; y < height; y += step) {
    for (let x = 0; x < width; x += step) {
      const u = dot(origin, right) + (x + 0.5 - width / 2) / ppu;
      const v = dot(origin, up) + (height / 2 - y - 0.5) / ppu;
      const actual = y * width + x;
      const ref = hit(name, id, u, v);
      // Omit ambiguous exact edges and grazing rays.
      const eps = 0.02 / ppu;
      if ([[-eps,-eps],[-eps,eps],[eps,-eps],[eps,eps]].some(([dx,dy]) =>
        hit(name, id, u + dx, v + dy)?.id !== ref?.id)) continue;
      rays++;
      assert.equal(mask[actual*3], ref ? 255 : 0, [name,id,x,y,'coverage'].join(' '));
      if (!ref) continue;
      const label = [name,id,x,y,ref.id].join(' ');
      assert.equal(parts.get(part.readUIntLE(actual*3,3))?.name, ref.id, label);
      const expected = dot(ref.point, forward) - dot(origin, forward);
      const error = Math.abs(depth.readFloatLE(actual*4) - expected);
      maxDepth = Math.max(maxDepth,error);
      assert.ok(error < 1e-5, label + ' depth ' + error);
      if (ref.id === 'wire') continue; // polygon facet boundary, smooth shading
      const normal = [0,1,2].map(i => normals[actual*3+i] / 127.5 - 1);
      const angle = Math.acos(Math.min(1, dot(normal, ref.normal) / Math.hypot(...normal))) * 180 / Math.PI;
      maxAngle = Math.max(maxAngle,angle);
      assert.ok(angle < 1, label + ' normal ' + angle);
    }
  }
}

// Metadata, SVG and numeric outputs are deterministic for a given design,
// builder and environment. Browser rasterization can round display colors
// differently. Verify each digest, then compare those images as pixels.
function compareRepeat(manifest, read) {
  const repeat = file => readFileSync(join(root, 'repeat', file));
  const { files, ...metadata } = manifest;
  const { files: rerun, ...again } = JSON.parse(repeat('manifest.json'));
  assert.deepEqual(again, metadata);
  assert.equal(rerun.length, files.length);
  let changed = 0, maxDelta = 0;
  for (const [i,file] of files.entries()) {
    const {path,role,view} = file;
    const data = repeat(path);
    assert.deepEqual(rerun[i], {
      path, role, view, bytes:data.length, sha256:createHash('sha256').update(data).digest('hex'),
    });
    if (file.sha256 === rerun[i].sha256) continue;
    assert.ok(['beauty','clay'].includes(role) || path === 'sheet.png', 'Nondeterministic '+path);
    const size = view === null ? {width:3360,height:2376} : manifest.views.find(v => v.id === view);
    const before = pixels(read(path),size.width,size.height,4);
    const after = pixels(data,size.width,size.height,4);
    for (let j=0; j<before.length; j++) {
      if (before[j]===after[j]) continue;
      assert.notEqual(j%4, 3, 'Coverage changed in '+path);
      changed++;
      maxDelta = Math.max(maxDelta, Math.abs(before[j]-after[j]));
    }
  }
  console.log('Ruler repeat', { changedChannels:changed, maxDelta });
  assert.ok(maxDelta<=1 && changed<=32, 'Review display raster differences');
}

for (const name of [...Object.keys(cases), 'fan','headland','starter','signal','relay','orrery']) {
  const read = path => readFileSync(join(root, name, path));
  const m = JSON.parse(read('manifest.json'));
  assert.equal(m.version, 1);
  assert.equal(m.files.length, 29);
  assert.equal(new Set(m.files.map(f => f.path)).size, 29);
  for (const file of m.files) {
    assert.match(file.path, /^[a-z-]+\.(png|svg|f32)$/);
    const data = read(file.path);
    assert.equal(data.length, file.bytes);
    assert.equal(createHash('sha256').update(data).digest('hex'), file.sha256);
  }
  const parts = new Map(m.parts.map(p => [p.id,p]));
  const materials = new Set(m.materials.map(p => p.id));
  assert.equal(parts.size, m.parts.length);
  assert.equal(materials.size, m.materials.length);
  assert.deepEqual(m.views.map(v => v.id), Object.keys(axes));
  const sheet = read('sheet.svg').toString();
  const drawing = pixels(read('sheet.png'), 3360, 2376, 4);
  assert.ok(drawing.some((v,i) => i%4 === 0 && v < 90));
  if (cases[name]) assert.equal(m.metresPerUnit, 0.01);
  if (name === 'hinge') {
    assert.deepEqual(m.parts.find(p => p.name === 'pivot').pivot, pivot);
    assert.ok(!m.parts.some(p => p.name === 'hidden'));
  }
  if (name === 'ruler') {
    for (const label of ['200 mm','20 mm','12.5 mm']) assert.ok(sheet.includes(label));
    compareRepeat(m,read);
  }
  for (const camera of m.views) {
    const { id, width: w, height: h, right, up, forward, ppu } = camera;
    assert.equal(ppu, m.views[0].ppu);
    assert.deepEqual([right,up,forward], axes[id]);
    assert.ok(sheet.includes(id.toUpperCase()));
    const lines = read(id + '-lines.svg').toString();
    assert.ok(lines.includes('viewBox="0 0 ' + w + ' ' + h + '"'));
    const groups = [...lines.matchAll(/data-part="(\d+)"/g)];
    assert.ok(groups.length && groups.every(g => parts.has(+g[1])));
    const image = (role, channels) => pixels(read(id + '-' + role + '.png'), w,h,channels);
    const mask = image('mask'), part = image('part'), material = image('material');
    const depth = read(id + '-depth.f32'), normals = image('normals'), preview = image('depth-preview');
    const beauty = image('beauty',4), clay = image('clay',4);
    assert.equal(depth.length, 4*w*h);
    let hits = 0, mismatch = 0, missing = 0, extra = 0;
    for (let i = 0; i < w*h; i++) {
      const j = i*3, k = i*4, alpha = beauty[k+3], valid = !!mask[j];
      assert.equal(clay[k+3], alpha);
      const p = part.readUIntLE(j,3), mat = material.readUIntLE(j,3), d = depth.readFloatLE(k);
      assert.equal(mask.readUIntLE(j,3), valid ? 0xffffff : 0);
      if (valid) {
        hits++;
        assert.ok(parts.has(p) && parts.get(p).material === mat && materials.has(mat));
        assert.ok(d >= camera.near && d <= camera.far);
        const len = Math.hypot(normals[j]-127.5,normals[j+1]-127.5,normals[j+2]-127.5);
        assert.ok(Math.abs(len-127.5) < 0.88);
      } else {
        assert.ok(!p && !mat && d === 0 && preview.readUIntLE(j,3) === 0);
      }
      if (valid !== (alpha >= 128)) {
        mismatch++;
        assert.ok([-w-1,-w,-w+1,-1,1,w-1,w,w+1].some(offset =>
          !!mask[(i+offset)*3] !== valid || (beauty[(i+offset)*4+3] >= 128) === valid),
          name + " registration " + id + " " + i);
      }
      if (valid && alpha === 0) missing++;
      if (!valid && alpha === 255) extra++;
    }
    console.log(name, id, { hits, mismatch, missing, extra });
    assert.ok(hits > 0);
    assert.ok(missing + extra <= 0.001*hits + 1);
    if (name === 'fan' && id === 'front') {
      // The badge face is 3.97 cm forward of the shaft and centered at Z = 20.6.
      const x = Math.floor(w/2 - camera.origin[0]*ppu);
      const y = Math.floor(h/2 - (21.6 - camera.origin[2])*ppu);
      const sample = y*w + x;
      assert.equal(parts.get(part.readUIntLE(3*sample,3)).name, 'badge');
      const point = [camera.origin[0]+(x+0.5-w/2)/ppu, camera.origin[1]+depth.readFloatLE(4*sample),
        camera.origin[2]-(y+0.5-h/2)/ppu];
      assert.ok(Math.abs(point[1]+3.97) < 1e-5);
      console.log('badge XYZ cm', point);
    }
    if (cases[name]) analytic(name, camera, part, mask, depth, normals, parts);
    if (name === 'rod' && id === 'front') {
      const damaged = Buffer.from(part);
      const panel = m.parts.find(p => p.name === 'panel').id;
      for (let i = 0; i < w*h; i++) {
        if (parts.get(part.readUIntLE(i*3,3))?.name === 'wire') damaged.writeUIntLE(panel, i*3, 3);
      }
      assert.throws(() => analytic(name, camera, damaged, mask, depth, normals, parts), /wire/);
      analytic(name, camera, part, mask, depth, normals, parts);
      console.log('Missing wire ID rejected. Corrected map passed.');
    }
  }
}
console.log({ rays, maxDepth, maxAngle });
