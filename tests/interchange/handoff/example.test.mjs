import assert from 'node:assert/strict';
import test from 'node:test';
import {
  evaluateScene, prepareHandoff, verifyHandoff,
} from '../../../skills/build-html-3d/scripts/handoff.mjs';
import { pixels } from '../../export/views/png.mjs';
import { readAsset } from '../reader/index.mjs';
import { source, details, textures, renderInputs, landmarks } from './fixture.mjs';
import { render } from './render.mjs';

const prepare = time => prepareHandoff(evaluateScene(source, { time, layers: ['dial'] }),
  { details, textures, renderInputs });

test('the finished reflector retains both slots, mirrored seam and all unlit channels', () => {
  const { glb } = prepare(0);
  const { doc, images, get } = readAsset(glb, { metresPerUnit: 0.01 });
  const node = id => doc.nodes[doc.extras.idMap[id]];
  assert.equal(node('bearing-front').mesh, node('bearing-back').mesh);
  assert.ok(node('hinge').children.includes(doc.extras.idMap.tip));
  assert.ok(node('graduations').children.includes(doc.extras.idMap['tick-6']));
  assert.equal(node('calibration'), undefined);
  const [cap, film] = doc.meshes[node('tip').mesh].primitives;
  assert.notEqual(cap.material, film.material);
  const { POSITION, TANGENT, TEXCOORD_0 } = film.attributes;
  assert.equal(doc.accessors[POSITION].count, 8);
  const seam = [1,6].map(i => get(film.indices,i));
  assert.deepEqual(...seam.map(i => get(POSITION,i)));
  assert.deepEqual(seam.map(i => get(TEXCOORD_0,i)), [[1,1],[0,1]]);
  assert.deepEqual(seam.map(i => get(TANGENT,i)[3]), [-1,1]);
  const m = doc.materials[film.material], pbr = m.pbrMetallicRoughness;
  assert.equal(pbr.metallicRoughnessTexture.index, m.occlusionTexture.index);
  assert.equal(m.occlusionTexture.strength, 0.8);
  assert.equal(m.normalTexture.scale, 0.82);
  assert.deepEqual(m.emissiveFactor, [0.6,0.4,0.2]);
  function sample(binding, x, y) {
    const image = images[doc.textures[binding.index].source];
    const data = pixels(image,128,64,4), offset = (128*y+x)*4;
    return [...data.subarray(offset,offset+3)];
  }
  // Independent sRGB reference samples in the vermilion paint and chevron.
  const encoded = a => a.map(x => Math.round(255*(x < 0.0031308 ? 12.92*x : 1.055*x**(1/2.4)-0.055)));
  assert.deepEqual(sample(pbr.baseColorTexture,0,0), encoded([0.85,0.095,0.032]));
  assert.deepEqual(sample(pbr.baseColorTexture,75,32), encoded([1,0.84,0.46]));
  assert.deepEqual(sample(m.emissiveTexture,0,0), [0,0,0]);
  assert.deepEqual(sample(m.emissiveTexture,75,32), encoded([0.55,0.21,0.018]));
  // Linear ORM and tangent normals. Allow two levels for subpixel averaging.
  for (const [x,y,roughness,metal] of [[0,0,0.63,0.12],[7,0,0.63,0.12],[75,32,0.28,0.6]]) {
    const phase = 2*Math.PI*(9*(x+0.5)/128 + 3*(y+0.5)/64);
    const slope = Math.cos(phase), n = [0.56*slope,0.28*slope,1];
    const normal = n.map(a => 0.5+0.5*a/Math.hypot(...n));
    const orm = [0.83+0.16*Math.sin(phase),roughness,metal];
    for (const [map,expected] of [[m.occlusionTexture,orm],[m.normalTexture,normal]]) {
      const actual = sample(map,x,y);
      assert.ok(actual.every((b,k) => Math.abs(b-255*expected[k]) <= 2), 'Channel or orientation mismatch');
    }
  }
});

test('GLB pixel projections locate the fitting, reflector and opt-in marks in each finished view', () => {
  const probes = [
    { id: 'tip', point: [0.55,-0.82,0] },
    { id: 'tip', point: [-8.58,-0.76,0] },
    { id: 'tip', point: [-6.8,-0.76,0] },
    // The tick is 0.08 cm thick. Sample its front face, since the pivot
    // projects onto a blended side edge in the oblique view.
    { id: 'tick-6', point: [0,-0.04,0] },
  ];
  const previous = new Map();
  for (const time of [0,1]) {
    const result = prepare(time);
    const report = verifyHandoff({ ...result, source }, { landmarks: [...landmarks(time), ...probes] });
    assert.deepEqual(report.counts, { nodes: 20, instances: 17, meshes: 11,
      materials: 7, images: 4, cameras: 2, triangles: 644 });
    assert.deepEqual(report.views.map(v => v.type), ['orthographic','perspective']);
    const dimensions = [0.25367626, time ? 0.1717255 : 0.11281446, 0.14442018];
    assert.ok(report.dimensions.every((x,k) => Math.abs(x-dimensions[k]) < 1e-6));
    for (const view of report.views) {
      const png = render(result.asset,result.textures,result.renderInputs,view.name);
      const rgb = pixels(png,960,640);
      const marks = view.landmarks.slice(-probes.length);
      const [cap,paint,stripe,tick] = marks.map(({pixel}) => {
        const [x,y] = pixel.map(Math.floor), offset = (960*y+x)*3;
        assert.ok(x > 0 && y > 0 && x < 959 && y < 639);
        return [...rgb.subarray(offset,offset+3)];
      });
      assert.ok(cap[0] > 190 && cap[1] > 130 && cap[2] < 105, 'Expected gold cap');
      assert.ok(paint[0] > 180 && paint[1] < 115 && paint[2] < 80, 'Expected vermilion paint');
      assert.ok(stripe[0] > 220 && stripe[1] > 160 && stripe[2] < 170, 'Expected warm chevron');
      assert.ok(tick[0] > 225 && tick[1] > 205 && tick[2] < 205, 'Expected ivory tick');
      if (time) {
        const first = previous.get(view.name);
        assert.ok(first[0].pixel[1] - marks[0].pixel[1] > 150, 'Arm did not rise');
        assert.deepEqual(first[3].pixel, marks[3].pixel, 'Dial moved with arm');
      }
      previous.set(view.name, marks);
    }
  }
});

test('relighting changes the external proof without baking studio values into the portable maps', () => {
  const viewport = { width: 240, height: 160 };
  const evaluation = evaluateScene(source, { ...viewport, layers: ['dial'] });
  const prepareLight = light => prepareHandoff(evaluation, { details, textures,
    renderInputs: { ...renderInputs, ...viewport, samplesPerAxis: 1, light } });
  const first = prepareLight(renderInputs.light), second = prepareLight([0.75,-0.4,0.6]);
  assert.notEqual(first.receipt.renderInputsSha256, second.receipt.renderInputsSha256);
  assert.deepEqual(first.glb,second.glb);
  const preview = scene => render(scene.asset,scene.textures,scene.renderInputs,'fixed');
  assert.ok(!preview(first).equals(preview(second)));
});

test('the example renderer refuses unsupported surface and sampling modes', () => {
  const { asset } = prepare(0);
  const copy = structuredClone(asset), inputs = { ...renderInputs, width: 24, height: 16 };
  const renderCopy = () => render(copy,textures,inputs,'fixed');
  const film = copy.materials[copy.nodes[copy.idMap.tip].materials[1]];
  film.alphaMode = 'BLEND';
  assert.throws(renderCopy,/opaque/);
  film.alphaMode = 'OPAQUE';
  film.textures.normal.sampler.wrapT = 33071;
  assert.throws(renderCopy,/Unsupported fixture map normal/);
  film.textures.normal.sampler.wrapT = 10497;
  delete copy.meshes[copy.nodes[copy.idMap.tip].mesh].primitives[1].corners.uv0;
  assert.throws(renderCopy,/authored UV0/);
});
