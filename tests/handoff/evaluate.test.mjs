import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { load, resource } from '../../skills/build-html-3d/scripts/source.mjs';
import { evaluateScene, attachDetail, prepareHandoff, packageTextures,
  worldMatrices, transformPoint } from '../../skills/build-html-3d/scripts/handoff.mjs';
import { validateAsset } from '../../skills/build-html-3d/scripts/export/asset.mjs';
import { writeAsset } from '../../skills/build-html-3d/scripts/export/gltf/index.mjs';
import { snapshot } from '../../skills/build-html-3d/scripts/export/pose.mjs';

const sha = text => createHash('sha256').update(text).digest('hex');
const source = `
  s.set({ seekable: true, sourceUnit: 'cm', metresPerUnit: .01,
    layers: { trim: ['band'], test: ['mark'] } });
  s.group('post', { at: [3,1,2], turn: [0,0,90] }, () => {
    s.group('arm', () => {
      s.box('left', [1,0,0], [1,2,3], '#775533');
      s.box('right', [3,0,0], [1,2,3], '#775533');
      s.group('band', { visible: false }, () => {
        s.box('ring', [1,0,2], [1,2,1], '#112233');
        s.box('discard', [1,0,3], [1,1,1], '#ffffff', { visible: false });
      });
      s.box('mark', [3,0,2], [1,2,1], '#442211', { visible: false });
    });
  });
  let frames = 0;
  s.onFrame((time, dt) => {
    s.expect(dt === 0, 'Unexpected simulation step');
    s.pose('arm', { at: [0,3,++frames], turn: [0,0,45*time] });
  });
  s.view('front', 'Front', { yaw: 0, pitch: 0, span: 15, compact: .71, roll: 12 });
  s.view('oblique', 'Oblique', { yaw: 32, pitch: 18, fov: 37, compact: .8, roll: -7 });
`;

test('one trusted evaluation, one seek, then authored checks on the selected pose', t => {
  const log = t.mock.method(console, 'info', () => {});
  const body = '\uFEFFconsole.info("build");\r\n' + source + `
    s.test('selected pose', () => frames === 2 && s.node('ring').shown &&
      Math.abs(s.point('left')[0] + 1) < 1e-12);
  `;
  const result = evaluateScene(body, { time: 2, layers: ['trim'] });
  assert.equal(log.mock.callCount(), 1);
  assert.equal(result.sourceSha256, sha(body));
  assert.deepEqual(result.viewport, { width: 960, height: 640 });
  assert.deepEqual(result.checks.passed, ['selected pose']);
  assert.equal(result.time, 2);
  assert.match(result.losses.join(' '), /Motion frozen/);
  const { asset } = result;
  assert.equal(asset.metresPerUnit, .01);
  assert.ok(Object.isFrozen(asset.meshes[0].positions));
  assert.deepEqual(asset.nodes.map(n => n.parent), [null, 0, 1, 1, 1, 4]);
  assert.deepEqual(asset.nodes[1].local.slice(12,15), [0,3,2]);
  assert.equal(asset.nodes[2].mesh, asset.nodes[3].mesh);
  assert.deepEqual(asset.selectionSets, [{ name: 'trim', nodes: [4] }]);
  assert.deepEqual(asset.extras.reservedIdHashes, ['discard','mark'].map(sha).sort());
  assert.doesNotMatch(JSON.stringify(asset), /discard|mark/);
  assert.ok(writeAsset(validateAsset(JSON.parse(JSON.stringify(result)).asset)).files['scene.glb']);
});

test('visible-only default, deterministic named sets and no implicit hidden subtree', () => {
  const { asset, layers } = evaluateScene(source);
  assert.deepEqual(layers, []);
  assert.deepEqual(Object.keys(asset.idMap), ['post','arm','left','right']);
  const a = evaluateScene(source, { layers: ['trim','test'] });
  assert.deepEqual(a, evaluateScene(source, { layers: ['test','trim'] }));
  assert.deepEqual(a.layers, ['test','trim']);
  assert.deepEqual(a.asset.selectionSets, [{ name: 'test', nodes: [6] }, { name: 'trim', nodes: [4] }]);
  assert.equal(Object.hasOwn(a.asset.idMap, 'discard'), false);
  for (const request of [['discard'], ['toString'], ['band'], ['trim','trim'], 'trim', [null]]) {
    assert.throws(() => evaluateScene(source, { layers: request }), /layer/);
  }
  for (const suffix of ["s.set({layers:{trim:['left']}});", "s.set({layers:{trim:['absent']}});",
    "s.set({layers:{trim:['band','band']}});", "s.set({layers:{trim:[]}});",
    "s.set({layers:{trim:['discard']}});"]) {
    assert.throws(() => evaluateScene(source + suffix, { layers: ['trim'] }), /layer/);
  }
});

test('invalid pose, camera dimensions, units and failed or mutating checks fail closed', () => {
  for (const options of [{time:-1}, {time:NaN}, {width:1.5}, {height:0}, {part:'hidden'}, {layer:'test'}])
    assert.throws(() => evaluateScene(source, options));
  assert.throws(() => evaluateScene(source + 's.set({seekable:false});', { time: 1 }), /seekable/);
  assert.throws(() => evaluateScene(source, Object.create({ layers: ['trim'] })), /evaluation/);
  assert.throws(() => evaluateScene(source + 's.onFrame(null);', { time: 1 }), /seekable/);
  assert.throws(() => evaluateScene(source + "s.set({sourceUnit:'mm'});"), /unit/);
  assert.throws(() => evaluateScene(source + "s.test('bad pose', () => false);"), /bad pose/);
  assert.throws(() => evaluateScene(source + "s.test('move', () => s.pose('mark',{visible:true}));"),
    /changed the evaluated pose/);
});

test('orthographic and perspective cameras preserve rolled, compact and wide projections', () => {
  const original = load(source);
  for (const viewport of [{width:339,height:810}, {width:1280,height:460}]) {
    const { width, height } = viewport;
    for (const c of evaluateScene(source, viewport).asset.cameras) {
      const cam = original.camera(c.name, width, height), spec = c[c.type];
      assert.deepEqual([spec.znear, spec.zfar], [cam.near, cam.far]);
      for (const p of [[1,1,2], [0,2,-1], [-1,-1,1]]) {
        const dot = k => p.reduce((sum, x, i) => sum + (x - c.local[12+i]) * c.local[k+i], 0);
        const d = -dot(8), sy = spec.ymag ?? d * Math.tan(spec.yfov / 2);
        const sx = spec.xmag ?? sy * spec.aspectRatio;
        const projected = [width * (1 + dot(0)/sx)/2, height * (1 - dot(4)/sy)/2, d];
        const actual = cam.project(p);
        projected.forEach((x, i) => assert.ok(Math.abs(actual[i] - x) < 1e-9));
      }
    }
  }
});

const color = { colorSpace: 'srgb', width: 1, height: 1, rgba: Uint8Array.of(170,75,34,255) };
test('portable material conversion, shared UV projection, explicit losses and missing sets', () => {
  const body = source + `
    s.set({surface:'custom', live:true});
    s.onPick(() => {});
    s.pose('left', {material:{color:'#ab6543', opacity:.7, pattern:'wood'}});
  `;
  const { asset, losses } = evaluateScene(body, { materialOf: (draw, base) => {
    assert.deepEqual(Object.keys(draw), ['id','tag','cast']);
    if (draw.id === 'right') base.textures.baseColor = { id: 'paint' };
    return base;
  } });
  for (const message of ['shader', 'Procedural', 'Interactions', 'Live', 'Lighting'])
    assert.match(losses.join(' '), new RegExp(message));
  assert.equal(asset.materials[0].alphaMode, 'BLEND');
  assert.equal(asset.materials[0].baseColor[3], .7);
  assert.equal(asset.materials[1].textures.baseColor.colorSpace, 'srgb');
  const primitive = asset.meshes[0].primitives[0];
  assert.equal(primitive.corners.uv0.length, 2 * primitive.indices.length);
  const textures = packageTextures(asset.materials, { paint: color });
  assert.ok(writeAsset(asset, { textures }).files['scene.glb']);
  assert.throws(() => evaluateScene(source, { materialOf: async () => ({}) }), /synchronous/);
  assert.throws(() => evaluateScene(source, {
    materialOf: () => ({ textures: { normal: { id: 'bump', texCoord: 1 } } }),
  }), /UV1/);
});

function detail() {
  return {
    id: '__proto__', parent: 'arm', local: [1,0,0,0, 0,1,0,0, 0,0,1,0, 2,1,-1,1],
    mesh: { name: 'plate', open: true, positions: [0,0,0, 1,0,0, 1,1,0, 0,1,0],
      normals: [0,0,1, 0,0,1, 0,0,1, 0,0,1], bounds: { min:[0,0,0], max:[1,1,0] },
      primitives: [
        { slot:0, indices:[0,1,2], corners:{} },
        { slot:1, indices:[0,2,3], corners:{ uv1:[0,0, 1,1, 0,1] } },
      ] },
    materials: [0, { textures:{ baseColor:{ id:'paint', texCoord:1 } } }],
  };
}

test('detail remains local, binds two slots and shares no mutable data with its inputs', () => {
  const original = structuredClone(evaluateScene(source, { time: 2 }).asset);
  const input = detail(), derived = attachDetail(original, input);
  const node = derived.nodes[derived.idMap.__proto__];
  assert.equal(node.parent, original.idMap.arm);
  assert.deepEqual(node.local, input.local);
  assert.deepEqual(node.materials, [0,1]);
  const textures = packageTextures(derived.materials, { paint: color });
  assert.ok(writeAsset(derived, { textures }).files['scene.glb']);
  assert.equal(original.nodes.length, 4);
  assert.equal(original.materials.length, 1);
  input.local[12] = original.nodes[1].local[12] = 7;
  input.mesh.positions[0] = 8;
  assert.equal(node.local[12], 2);
  assert.equal(derived.nodes[1].local[12], 0);
  assert.equal(derived.meshes[node.mesh].positions[0], 0);
});

test('ordered attachments preserve earlier references and compose pivot transforms once', () => {
  const evaluation = evaluateScene(source, { time: 2 });
  const a = detail(), b = { ...detail(), id: 'tip', parent: a.id, materials: [0,1] };
  const single = attachDetail(evaluation.asset, a);
  const textures = packageTextures(single.materials, { paint: color });
  const { asset } = prepareHandoff(evaluation, { details: [a,b], textures });
  assert.deepEqual(asset, attachDetail(single, b));
  const frames = worldMatrices(asset);
  const tip = transformPoint(frames[asset.idMap.tip], [1,0,0]);
  assert.ok(Math.hypot(tip[0]+5, tip[1]+1, tip[2]-2) < 1e-12);
  assert.throws(() => prepareHandoff(evaluation, { details: [b,a], textures }), /parent/);
  assert.throws(() => prepareHandoff(evaluation, { details: [a,a], textures }), /duplicate/);
  assert.throws(() => attachDetail(evaluation.asset, { ...a, materials: [{},1] }), /material index/);
});

test('detail cannot reuse pruned IDs, guess a parent, introduce shear or bypass asset validation', () => {
  const original = JSON.parse(JSON.stringify(evaluateScene(source).asset));
  for (const change of [d => d.id = 'arm', d => d.id = 'discard', d => d.parent = 'band',
    d => d.local[4] = 1, d => d.world = d.local, d => d.mesh.bounds.max[0] = 10,
    d => d.mesh.primitives[0].indices[1] = 9, d => d.materials = [2,0],
    d => d.materials[1].unknown = true, d => d.mesh.primitives[1].corners = {}]) {
    const input = detail();
    change(input);
    assert.throws(() => attachDetail(original, input));
  }
});

test('active world matrices agree with the registered pose path at initial and sampled times', () => {
  for (const time of [0, .3, 1.5]) {
    const { asset } = evaluateScene(source, { time });
    const frames = worldMatrices(asset);
    for (const part of snapshot(source, { time }).parts) {
      const frame = frames[asset.idMap[part.name]];
      assert.deepEqual(frame, part.world);
      assert.deepEqual(transformPoint(frame, [0,0,0]), part.pivot);
    }
  }
});

test('the six original designs retain authored checks and calibrated cameras at time zero', () => {
  for (const name of ['starter','orrery','fan','relay','signal','headland']) {
    const { asset, checks } = evaluateScene(resource('assets/examples/' + name + '.js'));
    assert.ok(checks.passed.length, name);
    assert.deepEqual(asset.cameras.map(c => c.name), checks.views.map(v => v.id), name);
    assert.ok(asset.nodes.some(n => n.mesh !== null), name);
  }
});
