import test from 'node:test';
import assert from 'node:assert/strict';
import { tools, load, resource, check } from '../skills/build-html-3d/scripts/source.mjs';
import { fit } from '../skills/build-html-3d/scripts/fit.mjs';
const { M, Geometry: G } = tools;
const near = (x, y, tol = 1e-8) => assert.ok(Math.abs(x - y) < tol, x + ' vs ' + y);
function close(a, b) {
  assert.equal(a.length, b.length);
  for (let i = 0; i < a.length; i++) near(a[i], b[i]);
}

test('GPU matrix, projection, inverse rays and plane agree in both lens modes', () => {
  const bound = M.bounds([
    [-2, -3, -1],
    [3, 1, 4],
  ]);
  for (const [width, height] of [
    [390, 844],
    [1600, 1000],
    [2560, 900],
  ]) {
    for (const span of [undefined, 'auto'])
      for (const yaw of [-151, -45, 0, 55, 110, 177]) {
        for (const pitch of [0, 25, 89, 90]) {
          const spec = M.frame(bound, { yaw, pitch, roll: 17, span });
          const cam = M.camera(spec, width, height),
            m = cam.matrix;
          const points = M.corners(bound);
          for (const q of points) {
            const [x, y, z] = cam.project(q);
            assert.ok(x > 0 && x < width && y > 0 && y < height && z > cam.near && z < cam.far);
            const clip = [0, 1, 2, 3].map((j) =>
              [...q, 1].reduce((v, t, i) => v + t * m[j + i * 4], 0)
            );
            near((width * (clip[0] / clip[3] + 1)) / 2, x);
            near((height * (1 - clip[1] / clip[3])) / 2, y);
            assert.ok(clip[2] / clip[3] < 1 && clip[2] / clip[3] > -1);
            const ray = cam.ray(x, y);
            close(M.cross(ray.d, M.minus(q, ray.o)), [0, 0, 0]);
            if (Math.abs(ray.d[2]) > 1e-7) close(cam.plane(x, y, q[2]), q);
          }
        }
      }
  }
  const front = M.camera({ target: [0, 0, 0], distance: 5, yaw: 0, pitch: 0 }, 100, 100);
  assert.equal(front.plane(50, 50, 0), null);
  assert.equal(front.plane(50, 75, 1), null);
  assert.throws(() =>
    M.camera({ target: [0, 0, 0], distance: 5, yaw: 0, pitch: 0, fov: 190 }, 100, 100)
  );
});

test('Rounded measurements fit a camera and unseen landmarks independently', () => {
  const data = JSON.parse(resource('assets/examples/landmarks.json'));
  const a = fit(data);
  assert.ok(a.withinTolerance);
  near(a.camera.yaw, 34, 0.05);
  near(a.camera.pitch, 21, 0.05);
  assert.ok(a.fitRmsPx < 0.5 && a.holdoutRmsPx < 0.6);
  data.points.at(-1).pixel[1] += 12;
  const b = fit(data);
  assert.deepEqual(a.camera, b.camera);
  assert.ok(!b.withinTolerance && b.holdoutRmsPx > 7);
  assert.throws(() => fit({ ...data, points: Array(12).fill(data.points[0]) }), /Ambiguous|variable/);
});
test('Recover lens changes and orthographic framing without inventing depth', () => {
  const size = [1600, 900];
  for (const span of [undefined, 11]) {
    const camera = { target: [0, 0, 1], distance: 12, fov: 39, yaw: -22, pitch: 33, roll: 8, span };
    const cam = M.camera(camera, ...size);
    const points = M.corners({ lo: [-2, -1, 0], hi: [2, 1, 2] }).map((world) => ({
      world,
      pixel: cam.project(world).slice(0, 2),
    }));
    const a = fit({
      size,
      points,
      camera: { ...camera, yaw: -29, pitch: 39, roll: 0, span: span ? 13 : undefined, fov: 45 },
      solve: ['yaw', 'pitch', 'roll', ...(span ? ['span'] : ['distance', 'fov'])],
    });
    assert.ok(a.maxPx < 1e-5);
    if (span) assert.throws(() => fit({ size, points, camera, solve: ['distance'] }), /variables/);
  }
});
test('Every solid has paired edges, positive signed volume and indexed unit normals', () => {
  const outline = [
    [0, 0],
    [2, 0],
    [2, 1],
    [1, 1],
    [1, 3],
    [0, 3],
  ];
  const parts = [
    G.box([2, 3, 4]),
    G.box([2, 3, 4], 0.3),
    G.extrude(outline, 1, 3),
    G.extrude([...outline].reverse(), 1, 3),
    G.ring(2, 0.21, 27),
    G.lathe(
      [
        [1, 0],
        [0.6, 0.9],
        [0, 2],
      ],
      19
    ),
    G.sphere(11, 7),
    G.sweep(
      [
        [0, 0, 0],
        [0, 0, 1],
        [1, 0, 1],
        [2, 0, 0.75],
      ],
      [0.1, 0.2, 0.12, 0.25],
      7
    ),
  ];
  const volumes = parts.map((raw) => {
    const mesh = G.prepare(raw, { crease: 44 });
    const volume = mesh.faces.reduce(
      (sum, [i, j, k]) => sum + M.dot(raw.vertices[i], M.cross(raw.vertices[j], raw.vertices[k])) / 6,
      0
    );
    assert.ok(volume > 0);
    for (let j = 0; j < mesh.data.length; j += 6)
      near(Math.hypot(...mesh.data.slice(j + 3, j + 6)), 1, 1e-5);
    for (const i of mesh.indices) assert.ok(i >= 0 && i < mesh.data.length / 6);
    return volume;
  });
  near(volumes[0], 24);
  assert.ok(volumes[1] < 24);
  near(volumes[2], 8);
  near(volumes[3], 8);
});
test('Bad solid construction fails with local diagnoses', () => {
  const tri = {
    vertices: [
      [0, 0, 0],
      [1, 0, 0],
      [0, 1, 0],
    ],
    faces: [[0, 1, 2]],
  };
  assert.throws(() => G.prepare(tri), /Open boundary/);
  assert.ok(G.prepare(tri, { open: true }).open);
  assert.throws(() => G.prepare({ ...tri, faces: [[0, 1, 1]] }), /Degenerate/);
  assert.throws(() => G.prepare({ ...tri, faces: [[0, 1, 4]] }), /Invalid triangle/);
  assert.throws(
    () =>
      G.prepare({
        ...tri,
        faces: [
          [0, 1, 2],
          [0, 1, 2],
        ],
      }),
    /winding/
  );
  assert.throws(
    () =>
      G.extrude(
        [
          [0, 0],
          [2, 2],
          [2, 0],
          [0, 3],
        ],
        0,
        1
      ),
    /intersecting/
  );
  assert.throws(
    () =>
      G.prepare(
        {
          vertices: [
            [1e9, 0, 0],
            [1e9 + 1, 0, 0],
            [1e9, 1, 0],
          ],
          faces: [[0, 1, 2]],
        },
        { open: true }
      ),
    /float32/
  );
  assert.throws(() => G.box([1, 1, 1], 0.5), /Bevel/);
  assert.throws(() => G.ring(1, 1), /radius/);
  assert.throws(
    () =>
      G.sweep(
        [
          [0, 0, 0],
          [0, 0, 0],
        ],
        0.1
      ),
    /direction/
  );
  assert.throws(() => load("s.box('a',[0,0,0],[1,2,3],'#ff1111');s.group('a',()=>{});"), /duplicate/);
});
test('Moving a nested group changes both hits and occlusion using the same coordinates', () => {
  const scene = load(`
    s.group('mount',{at:[1,2,0],turn:[0,0,90]},()=>{
      s.box('foot',[0,0,.25],[2,2,.5],'#ffffff');
      s.group('bearing',{at:[0,0,.5]},()=>s.box('cap',[0,0,.25],[.5,.5,.5],'#ffffcc'));
    });
    s.view('plan','Plan',{yaw:0,pitch:90,span:8,distance:5,target:[1,2,0]});
  `);
  const cam = scene.camera();
  const pick = () => scene.firstHit(cam.ray(800, 500));
  assert.equal(pick().id, 'cap');
  assert.ok(!scene.visibleFrom(cam, [1, 2, 0.501]));
  close(scene.point('cap'), [1, 2, 0.75]);
  scene.pose('bearing', { at: [1, 0, 0.5] });
  close(scene.point('cap'), [1, 3, 0.75]);
  assert.equal(pick().id, 'foot');
  assert.ok(scene.visibleFrom(cam, [1, 2, 0.501]));
  scene.isolate('bearing');
  assert.equal(pick(), null);
  scene.isolate();
  assert.ok(scene.inside(scene.node('cap'), 'mount'));
});
test('A protected face catches a thin off-center obstruction missed by a center ray', () => {
  const s = load(`
    s.box('surface',[0,0,-.1],[2,2,.2],'#114477');
    s.box('needle',[.49,.2,.5],[.0004,.006,.66],'#df4411');
    s.view('eye','Perspective',{yaw:3,pitch:72,distance:5,target:[0,0,0]});
    s.view('plan','Orthographic',{yaw:0,pitch:90,span:5,distance:5,target:[0,0,0]});
  `);
  const region = [
    [-1, -1, 0],
    [1, -1, 0],
    [1, 1, 0],
    [-1, 1, 0],
  ];
  for (const id of ['eye', 'plan']) {
    const cam = s.camera(id);
    assert.ok(s.visibleFrom(cam, [0, 0, 0]));
    const result = s.region(cam, region);
    assert.equal(result.inFrame, true);
    assert.equal(result.clear, false);
    assert.deepEqual(Array.from(result.blockers), ['needle']);
    assert.ok(s.region(cam, [...region].reverse(), { ignore: ['needle'] }).clear);
    assert.ok(s.region(cam, region, { gap: 0.9 }).clear);
  }
  const cam = s.camera('plan');
  assert.equal(
    s.region(
      cam,
      region.map((p) => p.map((v) => v * 4))
    ).inFrame,
    false
  );
  assert.throws(() => s.region(cam, [...region.slice(0, 3), [0, 0.2, 0.3]]), /planar/);
  assert.throws(
    () =>
      s.region(cam, [
        [0, 0, 0],
        [1, 0, 0],
        [1, 1, 0],
        [0.4, 0.3, 0],
        [0, 1, 0],
      ]),
    /convex/
  );
});
test('Authored assertions can reject otherwise valid geometry', () => {
  const s = load(
    "s.sphere('marble',[0,0,2],1,'#123456');s.test('desk contact',()=>s.bounds().lo[2]===0)"
  );
  assert.throws(() => check(s), /desk contact/);
});
