// Zephyr, a small desk fan. All dimensions in cm. World Z points up.
// The head is built on a single local axle. Positive local Z faces the viewer.
const shaftHeight = 20.6,
  radius = 11.45,
  hingeY = 5.55,
  baseZ = 2.23;
const zero = [0, 0, 0],
  rad = Math.PI / 180;
const polar = (r, a, z) => [r * Math.cos(a * rad), r * Math.sin(a * rad), z];
const enamel = { color: '#147b76', metal: 0.24, roughness: 0.32 };
const deep = { color: '#0d4549', metal: 0.29, roughness: 0.31 };
const cream = { color: '#f9ebc7', metal: 0.12, roughness: 0.38 };
const dark = { color: '#142c31', roughness: 0.61 };
const gold = { color: '#dfae5e', metal: 0.75, roughness: 0.3 };
const wire = { color: '#efd9ae', metal: 0.66, roughness: 0.37 };
const vane = { color: '#ee732b', metal: 0.28, roughness: 0.36 };
const marker = { color: '#ffcc7d', emit: 0.65, roughness: 0.33 };
const speeds = ['Stop', 'Low', 'Mid', 'High'],
  rpm = [0, 32, 59, 93];
const keyY = -3.39,
  keyGap = 1.99;
const buttonCenter = (i) => [(i - 1.5) * keyGap, keyY, baseZ];
s.set({
  clearFooter: true,
  actionsLabel: 'Fan speed',
  title: 'Zephyr',
  eyebrow: 'Desk fan   /   23 cm',
  accent: '#ffc983',
  sky: '#435e61',
  horizon: '#14272a',
  ambient: 0.62,
  exposure: 1.04,
  sun: [-4, -6, 7],
  light: '#ffedcf',
  intensity: 1.17,
  shadows: 1536,
  seekable: true,
  metresPerUnit: 0.01,
  description: 'Press a speed key on the base or below. Drag to turn the fan.',
  pickHelp: 'Press a speed key on the base or select a part to inspect it.',
  surface:
    'if(region==2.) { color=mix(color,vec3(1.,.67,.29),.45*smoothstep(3.,11.,length(local.xy))); }',
});
const lens = { target: [0, 0.9, 14.45], compact: 0.408, near: 0.13, far: 2150 };
s.view('desk', 'Desk', { ...lens, yaw: 24, pitch: 13, distance: 86, fov: 45 });
s.view('front', 'Front', { ...lens, yaw: 0, pitch: 0, span: 69 });
s.view('side', 'Side', { ...lens, yaw: 90, pitch: 0, span: 69 });
s.view('back', 'Back', { ...lens, yaw: 149, pitch: 17, distance: 86, fov: 45 });
const shape = (id, profile, m, opt = {}) =>
  s.lathe(id, opt.at ?? zero, profile, m, { segments: 72, ...opt });
const hoop = (id, r, z, t, m, opt = {}) =>
  s.ring(id, [0, 0, z], r, t, m, { segments: 80, sides: 8, ...opt });
const disk = (id, r, a, b, m, opt = {}) =>
  s.rod(id, [0, 0, a], [0, 0, b], r, m, { segments: 64, ...opt });

s.group(
  'base',
  {
    title: 'Weighted foot',
    note: 'The front keys latch one at a time. The rubber feet sit on the desk plane.',
  },
  () => {
    for (const x of [-1, 1])
      for (const y of [-1, 1])
        s.rod(
          'pad' + x + ':' + y,
          [4.4 * x, 1 + 5.2 * y, 0],
          [4.4 * x, 1 + 5.2 * y, 0.37],
          0.84,
          dark,
          { segments: 24 }
        );
    const foot = { at: [0, 1, 0], scale: [1, 1.18, 1], segments: 96 };
    shape(
      'sole',
      [
        [7, 0.31],
        [7.25, 0.41],
        [7.34, 0.6],
        [7.34, 0.8],
      ],
      dark,
      foot
    );
    shape(
      'beading',
      [
        [7.28, 0.76],
        [7.43, 0.82],
        [7.43, 0.97],
        [7.36, 1.01],
      ],
      gold,
      foot
    );
    shape(
      'base-shell',
      [
        [7.35, 0.97],
        [7.46, 1.04],
        [7.44, 1.28],
        [7.25, 1.61],
        [6.85, 1.99],
        [6.37, 2.17],
        [5.98, baseZ],
      ],
      enamel,
      foot
    );
    s.box('panel', [0, keyY, baseZ], [8.65, 2.09, 0.19], deep, { bevel: 0.09 });
  }
);
s.group(
  'column',
  {
    at: [0, hingeY, 0],
    title: 'Pedestal and pivot',
    note: 'The column lands under the motor. A lateral pin passes through the two cheeks of its clevis.',
  },
  () => {
    const foot = { scale: [1, 1, 1], at: [0, -0.9, 0] };
    shape(
      'socket',
      [
        [3.3, 2.16],
        [3.32, 2.29],
        [3.21, 2.4],
        [3.1, 2.43],
      ],
      gold,
      foot
    );
    shape(
      'stem-lower',
      [
        [3.13, 2.4],
        [3.13, 2.54],
        [2.83, 2.88],
        [2.43, 3.18],
        [1.98, 3.78],
        [1.75, 4.54],
        [1.61, 5.48],
        [1.57, 6.32],
      ],
      enamel,
      foot
    );
    s.tube(
      'neck',
      [
        [0, -0.9, 6.18],
        [0, -0.9, 6.61],
        [0, -0.86, 7.6],
        [0, -0.61, 9.56],
        [0, -0.29, 11.4],
        [0, -0.06, 13.2],
        [0, 0, 14.3],
        [0, 0, 15.3],
      ],
      [1.57, 1.53, 1.4, 1.23, 1.12, 1.06, 1.12, 1.32],
      enamel,
      { segments: 48 }
    );
    s.rod('stem-band', [0, -0.9, 6.17], [0, -0.9, 6.45], 1.585, gold, { segments: 48 });
    disk('joint-band', 1.34, 14.97, 15.35, gold);
    s.box('knuckle', [0, 0, 16.14], [1.87, 2.18, 2.62], deep, { bevel: 0.31 });
    for (const sign of [-1, 1]) {
      const x = sign * 1.21;
      s.box('cheek' + sign, [x, 0, 16.94], [0.56, 2.58, 2.05], enamel, { bevel: 0.18 });
      s.rod('cheek-end' + sign, [0.94 * sign, 0, 15.97], [1.49 * sign, 0, 15.97], 1.3, enamel, {
        segments: 40,
      });
      s.rod('pivot' + sign, [0, 0, 15.97], [1.64 * sign, 0, 15.97], 0.88, gold, { segments: 48 });
      s.rod('pivot-head' + sign, [1.63 * sign, 0, 15.97], [1.74 * sign, 0, 15.97], 0.61, deep, {
        segments: 40,
      });
      s.box('pivot-slot' + sign, [1.75 * sign, 0, 15.97], [0.05, 0.17, 0.83], gold, {
        turn: [24, 0, 0],
      });
    }
  }
);

let selected = 1;
function pressKey(i) {
  const p = buttonCenter(i);
  if (i === selected) p[2] -= 0.29;
  s.pose('key-' + i, { at: p });
  s.pose('trim-' + i, { material: i === selected ? marker : gold });
}
for (let i = 0; i < speeds.length; i++) {
  const tag = { title: speeds[i], note: 'Select this key to set the rotor.' };
  s.group('bezel-' + i, { at: buttonCenter(i), ...tag }, () => {
    disk('well-' + i, 0.86, 0.07, 0.17, dark, { segments: 32 });
    hoop('trim-' + i, 0.8, 0.16, 0.055, gold, { segments: 36 });
  });
  s.group('key-' + i, { ...tag }, () => {
    shape(
      'cap-' + i,
      [
        [0.68, 0.12],
        [0.71, 0.19],
        [0.71, 0.65],
        [0.64, 0.74],
        [0.53, 0.77],
      ],
      i ? cream : '#d3492c',
      { segments: 36 }
    );
    if (i === 0) s.box('stop-mark', [0, 0, 0.785], [0.45, 0.45, 0.045], cream, { bevel: 0.016 });
    for (let j = 0; j < i; j++)
      s.box('stripe' + i + '-' + j, [(j - (i - 1) / 2) * 0.245, 0, 0.785], [0.112, 0.56, 0.045], deep, {
        bevel: 0.015,
      });
  });
  pressKey(i);
}

// Curved, pitched, closed foil. The radius and angular width vary independently.
// Two skins are joined along every edge so the blade has a visible thickness.
function blade() {
  const vertices = [],
    faces = [],
    nr = 24,
    nc = 10;
  const v = (side, i, j) => side * (nr + 1) * (nc + 1) + i * (nc + 1) + j;
  const quad = (a, b, c, d) => faces.push([a, b, c], [a, c, d]);
  for (let side = 0; side < 2; side++)
    for (let i = 0; i <= nr; i++)
      for (let j = 0; j <= nc; j++) {
        const t = i / nr,
          u = (j * 2) / nc - 1;
        const r = 1.5 + 8.99 * t;
        const w = 7 + 16 * Math.sin(Math.PI * t) ** 0.54;
        const a = -12 + 35 * t ** 1.62 + w * u;
        const z = (0.38 + 0.56 * t) * u + 0.31 * (1 - u * u) + 0.069 * (side ? 1 : -1);
        vertices.push(polar(r, a, z));
      }
  for (let i = 0; i < nr; i++)
    for (let j = 0; j < nc; j++) {
      quad(v(1, i, j), v(1, i + 1, j), v(1, i + 1, j + 1), v(1, i, j + 1));
      quad(v(0, i, j), v(0, i, j + 1), v(0, i + 1, j + 1), v(0, i + 1, j));
    }
  const edge = (i, j, k, l) => quad(v(0, i, j), v(0, k, l), v(1, k, l), v(1, i, j));
  for (let i = 0; i < nr; i++) {
    edge(i, 0, i + 1, 0);
    edge(i + 1, nc, i, nc);
  }
  for (let j = 0; j < nc; j++) {
    edge(nr, j, nr, j + 1);
    edge(0, j + 1, 0, j);
  }
  return { vertices, faces };
}
const leaf = blade();
s.group('fan-head', { at: [0, 0, shaftHeight], turn: [90, 0, 0] }, () => {
  s.group(
    'motor',
    {
      title: 'Motor housing',
      note: 'Rear vents surround the bearing cover. The front boss carries the fixed guard.',
    },
    () => {
      shape(
        'motor-can',
        [
          [2.67, -9.23],
          [3.03, -9.08],
          [3.34, -8.77],
          [3.54, -8.25],
          [3.62, -7.4],
          [3.62, -4.16],
          [3.46, -3.68],
          [3.27, -3.39],
        ],
        enamel
      );
      hoop('motor-rim', 3.61, -7.38, 0.08, gold);
      hoop('rear-rim', 2.67, -9.19, 0.073, gold);
      disk('vent-screen', 2.64, -9.27, -9.2, dark);
      for (let j = 0; j < 22; j++)
        s.rod(
          'fin' + j,
          polar(0.88, (j * 360) / 22, -9.28),
          polar(2.64, (j * 360) / 22, -9.27),
          0.099,
          enamel,
          { segments: 8 }
        );
      disk('back-cap', 1.04, -9.47, -9.25, enamel);
      hoop('back-trim', 1, -9.46, 0.053, gold);
      disk('back-screw', 0.42, -9.52, -9.46, gold);
      s.box('back-slot', [0, 0, -9.532], [0.54, 0.067, 0.04], dark);
      disk('carrier', 3.43, -3.64, -3.04, deep);
      disk('boss', 2.12, -3.06, -2.47, gold);
      disk('bearing', 1.42, -2.5, -2.08, dark);
    }
  );
  s.group(
    'rotor',
    {
      title: 'Five-blade rotor',
      note: 'The shaft, hub and five pitched blades turn together. Press Stop to watch the rotor coast to rest.',
    },
    () => {
      disk('axle', 0.63, -2.39, -0.79, gold);
      shape(
        'hub',
        [
          [1.82, -1.22],
          [2.17, -1.02],
          [2.2, 0.96],
          [2.02, 1.33],
          [1.56, 1.63],
          [0.8, 1.79],
        ],
        deep
      );
      hoop('hub-lip', 2.15, 1.02, 0.069, gold);
      for (let i = 0; i < 5; i++)
        s.mesh('blade-' + i, leaf.vertices, leaf.faces, vane, {
          turn: [0, 0, i * 72],
          crease: 55,
          tag: 2,
        });
    }
  );
  s.group(
    'guard',
    {
      title: 'Wire guard',
      note: 'Two domed cages attach to a rolled rim. Six folded clips secure the guard halves.',
    },
    () => {
      shape(
        'rim',
        [
          [radius, -0.44],
          [radius + 0.11, -0.34],
          [radius + 0.11, 0.34],
          [radius, 0.44],
          [radius - 0.26, 0.44],
          [radius - 0.26, -0.44],
        ],
        enamel,
        { closed: true, segments: 112 }
      );
      for (const side of [1, -1]) {
        const front = side > 0;
        hoop('edge' + side, radius, 0.44 * side, 0.079, gold, { segments: 112 });
        const path = front
          ? [
              [1.93, 3.58],
              [5, 3.52],
              [8.5, 3.27],
              [10.4, 2.89],
              [11.15, 2.41],
              [radius, 1.56],
              [radius, 0.36],
            ]
          : [
              [3.32, 3.31],
              [5, 3.28],
              [8.5, 3.07],
              [10.4, 2.78],
              [11.15, 2.33],
              [radius, 1.51],
              [radius, 0.36],
            ];
        for (const [j, idx] of [1, 2, 4].entries()) {
          const [r, z] = path[idx];
          hoop('hoop-' + side + '-' + j, r, z * side, j === 2 ? 0.093 : 0.062, front ? wire : gold, {
            segments: 96,
          });
        }
        for (let j = 0; j < 36; j++) {
          const a = j * 10 + (front ? 0 : 5);
          s.tube(
            'spoke' + side + '-' + j,
            path.map(([x, z]) => [x, 0, side * z]),
            j % 6 ? 0.048 : 0.079,
            front ? wire : gold,
            { turn: [0, 0, a], segments: 6 }
          );
        }
      }
      for (let i = 0; i < 6; i++) {
        const a = i * 60;
        s.box('clip' + i, polar(radius + 0.13, a, 0), [0.21, 0.69, 1.68], gold, {
          turn: [0, 0, a],
          bevel: 0.08,
        });
        s.rod('pin' + i, polar(radius + 0.22, a, 0), polar(radius + 0.28, a, 0), 0.134, deep);
      }
      shape(
        'medal',
        [
          [1.89, 3.38],
          [2.13, 3.51],
          [2.18, 3.72],
          [2.05, 3.88],
          [1.93, 3.92],
        ],
        gold
      );
      disk('badge', 1.94, 3.88, 3.97, deep);
      hoop('badge-line', 1.65, 3.97, 0.033, gold);
      for (let i = -1; i <= 1; i++)
        s.tube(
          'breeze' + i,
          Array.from({ length: 17 }, (_, j) => {
            const f = j / 16;
            return [(f - 0.5) * 2.16 + i * 0.17, i * 0.42 + 0.16 * Math.sin(2 * Math.PI * f), 4];
          }),
          0.075,
          cream,
          { segments: 8 }
        );
    }
  );
});

// Integrate a linear ramp analytically, including a change of target mid-ramp.
let epoch = 0,
  phase = 11,
  initial = rpm[selected],
  duration = 0,
  liveViewer;
function readMotor(t) {
  const age = Math.max(0, t - epoch),
    end = rpm[selected],
    ramp = Math.min(age, duration);
  const speed = duration ? initial + ((end - initial) * ramp) / duration : end;
  const degrees = phase + 6 * ((ramp * (initial + speed)) / 2 + (age - ramp) * end);
  return { speed, degrees };
}
function chooseSpeed(i, viewer) {
  const state = readMotor(viewer.time);
  epoch = viewer.time;
  phase = state.degrees;
  initial = state.speed;
  duration = ((i === 0 ? 0.94 : 0.52) * Math.abs(initial - rpm[i])) / rpm[3] + 0.12;
  selected = i;
  speeds.forEach((_, k) => pressKey(k));
  liveViewer = viewer;
  viewer.setPlaying(true);
}
s.onFrame((t) => {
  const state = readMotor(t);
  s.pose('rotor', { turn: [0, 0, -state.degrees % 360] });
  if (selected === 0 && t >= epoch + duration && liveViewer?.playing) liveViewer.setPlaying(false);
});
speeds.forEach((name, i) =>
  s.action(name, (viewer) => chooseSpeed(i, viewer), { pressed: () => selected === i })
);
s.onPick((hit, { viewer }) => {
  if (!hit || s.isolated) return false;
  for (let i = 0; i < speeds.length; i++)
    if (s.inside(hit.part, 'key-' + i) || s.inside(hit.part, 'bezel-' + i)) {
      viewer.show(null);
      chooseSpeed(i, viewer);
      return true;
    }
  return false;
});

s.test('Desk contact and seated pedestal', () => {
  s.expect(Math.abs(s.bounds('base').lo[2]) < 1e-6, 'Feet above desk');
  s.expect(s.bounds('socket').lo[2] < s.bounds('base-shell').hi[2], 'Pedestal gap');
  const lower = s.point('stem-lower'),
    band = s.point('stem-band');
  s.expect(Math.hypot(lower[0] - band[0], lower[1] - band[1]) < 1e-6, 'Column collar off center');
  s.expect(s.bounds('cheek1').hi[2] > s.bounds('motor-can').lo[2], 'Motor gap');
});
s.test('Five blades attached to one coaxial rotor', () => {
  for (let i = 0; i < 5; i++) {
    const n = s.node('blade-' + i);
    s.expect(n.parent.id === 'rotor' && n.turn[2] === i * 72, 'Blade spacing');
    const [x, y, z] = s.point(n.id, n.mesh.vertices[0]);
    s.expect(Math.hypot(x, z - shaftHeight) < 2.17 && Math.abs(y) < 0.96, 'Root outside hub');
  }
  const [x, y, z] = s.point('axle');
  s.expect(Math.hypot(x, z - shaftHeight) < 1e-6 && y > 0, 'Axle off center');
});
s.test('Swept blade volume clears both guard halves at every angle', () => {
  const bladeIds = s.draws.filter((n) => n.id.startsWith('blade-'));
  const probes = (parts) =>
    parts.flatMap((n) =>
      n.mesh.vertices.map((p) => {
        const [x, y, z] = s.point(n.id, p);
        return [Math.hypot(x, z - shaftHeight), Math.abs(y)];
      })
    );
  const sweep = probes(bladeIds),
    r = Math.max(...sweep.map((p) => p[0])),
    half = Math.max(...sweep.map((p) => p[1]));
  const cage = probes(s.draws.filter((n) => s.inside(n, 'guard')));
  s.expect(
    cage.every(([radius, axial]) => radius > r + 0.45 || axial > half + 0.45),
    'Blade reaches guard'
  );
  s.expect(s.bounds('bearing').lo[1] > s.bounds('hub').hi[1], 'Hub strikes bearing');
});
s.test('All four keys can be pressed from the desk view', () => {
  const cam = s.camera('desk');
  speeds.forEach((_, i) => {
    const p = s.point('key-' + i, [0, 0, 0.77]);
    const [x, y] = cam.project(p);
    const hit = s.firstHit(cam.ray(x, y));
    s.expect(hit && s.inside(hit.part, 'key-' + i), 'Key ' + i + ' obscured');
  });
});
