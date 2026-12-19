// An invented desktop orrery. Measurements describe the mechanism, not an astronomical scale.
s.set({
  clearFooter: true,
  title: 'Meridian',
  eyebrow: 'Kinetic study',
  accent: '#f2c783',
  sky: '#192d38',
  horizon: '#0b131b',
  description: 'Select a world to inspect it. The speed control changes all three drives together.',
  sun: [-4, -3, 6],
  light: '#ffe8bf',
  ambient: 0.54,
  intensity: 1.24,
  exposure: 1.05,
  metresPerUnit: 0.07,
  surface: `
    if (region==1.) {
      float clouds=noise(local*3.+vec3(.01*seconds,0,0));
      float line=sin(local.z*42.+clouds*7.)*.5+.5;
      color=mix(color,vec3(.97,.77,.55),.43*line+.21*clouds);
    } else if (region==2.) {
      float band=noise(local*3.7)+.26*noise(local*11.);
      color=mix(color,vec3(.63,.87,.74),smoothstep(.58,.67,band)*.7);
      color=mix(color,vec3(.77,.88,.88),smoothstep(.76,.95,abs(local.z)+.12*band));
    } else if (region==3.) {
      float fleck=noise(local*4.2+noise(local*8.));
      color=mix(color,vec3(1.,.91,.59),fleck*.91);
      emission+=.34*fleck;
    } else if (region==4.) {
      float angle=atan(local.y,local.x);
      color*=.93+.07*sin(angle*90.);
    }
    if (region!=3.) {
      float bounce=1./(.45+dot(world-vec3(0.,0.,2.31),world-vec3(0.,0.,2.31)));
      emission+=.29*bounce*max(0.,dot(N,normalize(vec3(0.,0.,2.31)-world)));
    }
  `,
});
const deg = Math.PI / 180;
const polar = (r, a, z) => [r * Math.cos(a * deg), r * Math.sin(a * deg), z];
const bronze = { color: '#a86b37', metal: 0.8, roughness: 0.37, grain: 0.23, pattern: 'brushed' };
const gilt = { color: '#edb663', metal: 0.79, roughness: 0.28, grain: 0.18, pattern: 'brushed' };
const edge = { color: '#ffdf92', metal: 0.74, roughness: 0.23 };
const brass = { color: '#d7954b', metal: 0.81, roughness: 0.33 };
const ink = { color: '#112937', metal: 0.4, roughness: 0.34 };
const enamel = { color: '#0d4955', metal: 0.35, roughness: 0.33, grain: 0.16, pattern: 'stone' };
const wood = { color: '#502318', metal: 0.05, roughness: 0.39, grain: 0.72, pattern: 'wood' };
const patina = { color: '#30494c', metal: 0.72, roughness: 0.46 };
const origin = [0, 0, 0];
const disc = (id, r, z, h, m) => s.rod(id, [0, 0, z], [0, 0, z + h], r, m, { segments: 96 });
const hoop = (id, r, z, t, m) => s.ring(id, [0, 0, z], r, t, m, { segments: 112, sides: 8 });
function pedestal() {
  for (let i = 0; i < 6; i++) {
    const p = polar(2.57, 60 * i, 0);
    s.lathe(
      'foot-' + i,
      p,
      [
        [0.18, 0],
        [0.19, 0.045],
        [0.13, 0.086],
        [0.1, 0.13],
        [0.15, 0.18],
        [0.17, 0.225],
      ],
      bronze
    );
  }
  s.lathe(
    'walnut',
    origin,
    [
      [2.8, 0.219],
      [2.99, 0.263],
      [3.04, 0.322],
      [3, 0.372],
      [2.89, 0.44],
      [2.89, 0.567],
      [3.063, 0.607],
      [3.107, 0.671],
      [3.088, 0.744],
      [2.99, 0.765],
    ],
    wood,
    { segments: 128 }
  );
  hoop('skirt', 3.021, 0.337, 0.048, gilt);
  hoop('cord', 2.896, 0.503, 0.022, brass);
  hoop('lip', 3.081, 0.715, 0.029, edge);
  disc('face', 2.997, 0.761, 0.036, ink);
  disc('lacquer', 2.614, 0.798, 0.018, enamel);
  for (const [i, r] of [2.96, 2.69, 2.62, 2.33, 1.78, 1.31, 0.87, 0.61, 0.48].entries()) {
    hoop('engraving-' + i, r, r > 2.62 ? 0.797 : 0.816, i < 3 ? 0.016 : 0.0085, i < 3 ? gilt : brass);
  }
  for (let i = 0; i < 120; i++) {
    const tall = i % 10 === 0,
      medium = i % 5 === 0;
    const length = tall ? 0.204 : medium ? 0.14 : 0.071;
    s.box(
      'division-' + i,
      polar(2.928 - length / 2, i * 3, 0.801),
      [length, tall ? 0.037 : 0.015, 0.012],
      tall ? edge : gilt,
      { turn: [0, 0, i * 3] }
    );
    if (tall) {
      s.sphere('pin-' + i, polar(2.511, i * 3, 0.815), [0.041, 0.041, 0.029], edge, {
        segments: 12,
        rows: 6,
      });
      const size = i % 30 === 0 ? 2.29 : 1.69;
      s.extrude(
        'ray-' + i,
        [
          [0.44, -0.092],
          [size, 0],
          [0.44, 0.092],
          [0.55, 0],
        ],
        0.816,
        0.828,
        i % 30 === 0 ? gilt : brass,
        { turn: [0, 0, i * 3] }
      );
    }
  }
}
s.group(
  'plinth',
  {
    title: 'Graduated dial',
    note: 'A turned walnut body supports a lacquered dial with 120 brass divisions.',
  },
  pedestal
);
s.lathe(
  'spindle',
  origin,
  [
    [0.45, 0.817],
    [0.45, 0.88],
    [0.38, 0.915],
    [0.27, 0.96],
    [0.152, 1.04],
    [0.13, 1.9],
  ],
  bronze,
  { segments: 48 }
);
for (const [i, z] of [1.03, 1.265, 1.49, 1.83].entries()) {
  disc('drive-' + i, i === 3 ? 0.19 : 0.236, z - 0.09, 0.174, i % 2 ? patina : gilt);
  hoop('drive-rim-' + i, i === 3 ? 0.19 : 0.236, z + 0.054, 0.022, edge);
}
s.sphere(
  'star',
  [0, 0, 2.31],
  0.556,
  { color: '#f29b2d', roughness: 0.48, emit: 1.21 },
  {
    title: 'The central star',
    note: 'The small axial collar locates the star over the drive shaft.',
    tag: 3,
    segments: 64,
    rows: 36,
  }
);
hoop('equator', 0.556, 2.31, 0.017, gilt);
for (const sign of [-1, 1]) {
  hoop('tropic-' + sign, 0.498, 2.31 + sign * 0.246, 0.009, brass);
}
s.rod('pinion', [0, 0, 2.85], [0, 0, 3.035], 0.04, gilt);
s.sphere('pinion-cap', [0, 0, 3.039], 0.072, edge);
s.group(
  'arch',
  {
    turn: [0, 0, 10],
    title: 'Meridian arch',
    note: 'The engraved bow bears on two sockets outside the rotating arms.',
  },
  () => {
    for (const sign of [-1, 1]) {
      const x = sign * 2.916;
      s.lathe(
        'socket' + sign,
        [x, 0, 0.799],
        [
          [0.16, 0],
          [0.146, 0.076],
          [0.105, 0.123],
          [0.105, 0.3],
        ],
        patina
      );
      s.rod('ferrule' + sign, [x, 0, 1.046], [x, 0, 1.143], 0.124, gilt);
    }
    const point = (r, a) => [r * Math.cos(a), 0, 1.123 + r * Math.sin(a)];
    for (const [i, r] of [2.851, 2.981].entries()) {
      const path = Array.from({ length: 85 }, (_, j) => point(r, (j * Math.PI) / 84));
      s.tube('band-' + i, path, i ? 0.028 : 0.022, i ? gilt : edge, { segments: 8 });
    }
    for (let i = 0; i <= 60; i++) {
      const a = (i * Math.PI) / 60;
      s.rod(
        'rung-' + i,
        point(2.851, a),
        point(2.981, a),
        i % 5 ? 0.007 : 0.018,
        i % 5 ? bronze : edge,
        { segments: 7 }
      );
    }
    s.rod('summit', [0, 0, 3.951], [0, 0, 4.206], 0.071, brass);
    s.sphere('crown', [0, 0, 4.23], 0.132, enamel);
    s.ring('finial', [0, 0, 4.23], 0.186, 0.023, gilt, { axis: [0, 1, 0] });
  }
);
function arm(id, radius, z, height, sizes, colors) {
  s.group(id, { at: [0, 0, z], title: id[0].toUpperCase() + id.slice(1) + ' drive' }, () => {
    s.beam(id + '-lever', [-radius[1], 0, 0], [radius[0], 0, 0], 0.084, 0.071, gilt, { bevel: 0.012 });
    const teeth = 24;
    const profile = Array.from({ length: teeth }, (_, i) =>
      [0, 3, 8, 11].map((phase, k) => {
        const r = k === 0 || k === 3 ? 0.273 : 0.317;
        return polar(r, (i * 360) / teeth + phase, 0).slice(0, 2);
      })
    ).flat();
    s.extrude(id + '-wheel', profile, -0.024, 0.024, brass);
    for (let i = 0; i < 2; i++) {
      const x = i ? -radius[i] : radius[i],
        key = id + '-' + i;
      const h = height[i] - z,
        r = sizes[i];
      s.rod(key + '-joint', [x, 0, -0.072], [x, 0, 0.092], 0.102, bronze);
      s.rod(key + '-shaft', [x, 0, 0.059], [x, 0, h], 0.035, gilt);
      s.rod(key + '-seat', [x, 0, h - r - 0.04], [x, 0, h - r + 0.032], r * 0.441, edge);
      s.sphere(key + '-body', [x, 0, h], r, colors[i].mat, {
        title: colors[i].title,
        tag: colors[i].tag || 0,
        note: colors[i].note,
        segments: 40,
        rows: 24,
      });
    }
    if (id === 'outer') {
      for (let i = 0; i < 3; i++)
        s.ring(
          'planet-ring-' + i,
          [radius[0], 0, height[0] - z],
          0.372 + i * 0.032,
          [0.012, 0.016, 0.008][i],
          i === 1 ? gilt : edge,
          { turn: [-18, 14, 0], segments: 72, sides: 8 }
        );
    }
  });
}
const weight = { mat: bronze, title: 'Counterweight', note: 'Balances the opposite end of the lever.' };
arm(
  'outer',
  [2.29, 2.37],
  1.03,
  [1.685, 1.612],
  [0.296, 0.269],
  [
    {
      mat: { color: '#b35c2d', roughness: 0.39 },
      title: 'Amber',
      tag: 1,
      note: 'Three concentric rings share one tilted equator.',
    },
    { mat: { color: '#147989', roughness: 0.3 }, title: 'Verdigris', tag: 2 },
  ]
);
arm(
  'middle',
  [1.53, 0.73],
  1.265,
  [1.811, 1.39],
  [0.212, 0.054],
  [{ mat: { color: '#ba4c30', roughness: 0.44, metal: 0.3 }, title: 'Cinnabar', tag: 1 }, weight]
);
arm(
  'inner',
  [1.046, 0.473],
  1.49,
  [2.045, 1.68],
  [0.158, 0.09],
  [{ mat: { color: '#3c8ebe', metal: 0.18, roughness: 0.2 }, title: 'Cobalt', tag: 2 }, weight]
);
let offset = 0,
  speed = 1;
s.onFrame((t) => {
  const phase = t * speed + offset;
  for (const [id, initial, rate] of [
    ['outer', -6, 5],
    ['middle', -103, 13],
    ['inner', 54, 26],
  ])
    s.pose(id, { turn: [0, 0, initial + phase * rate] });
});
s.action('Speed 1x', (viewer, button) => {
  const next = speed === 1 ? 4 : speed === 4 ? 0.25 : 1;
  offset += (speed - next) * viewer.time;
  speed = next;
  button.textContent = 'Speed ' + speed + 'x';
});
s.view('dial', 'Instrument', {
  yaw: 23,
  pitch: 26,
  distance: 16.6,
  fov: 39,
  target: [0, 0, 1.47],
  compact: 0.63,
});
s.view('plan', 'Plan', { yaw: 0, pitch: 90, span: 13.1, target: [0, 0, 1.3], compact: 0.59 });
s.view('drive', 'Gearing', { yaw: 61, pitch: 17, distance: 7.4, fov: 48, target: [0, 0, 1.61] });
s.test('Moving rings pass inside the arch throughout a revolution', () => {
  for (let i = 0; i < 3; i++) {
    const band = s.node('planet-ring-' + i);
    const radius = 2.851 - 0.022;
    for (const v of band.mesh.vertices) {
      const [x, y, z] = s.point(band.id, v);
      s.expect(Math.hypot(x, y, z - 1.123) < radius, 'Ring meets the meridian frame');
    }
  }
});
s.test('Counterweight passes below the inner arm', () => {
  s.expect(
    s.bounds('middle-1-body').hi[2] < s.bounds('inner-lever').lo[2],
    'Counterweight clips the lever'
  );
});
s.test('Dial seated on the plinth', () => {
  s.expect(Math.abs(s.bounds('face').lo[2] - s.bounds('walnut').hi[2]) < 0.01, 'Check the dial seat');
});
s.test('Spindle centered below the star', () => {
  const center = s.point('star');
  s.expect(Math.hypot(center[0], center[1]) < 1e-8, 'Axle shifted');
});
