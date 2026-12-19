// A small coastal diorama. The same shore outline locates the stone wall and foam.
const edge = [
  [-4, -0.81],
  [-3.64, -1.2],
  [-2.64, -1.35],
  [-1.82, -1.054],
  [-1.24, -1.19],
  [-0.81, -0.74],
  [0.11, -0.82],
  [0.81, -0.63],
  [1.89, -0.63],
  [1.98, 0.119],
  [2.182, 0.836],
  [1.87, 1.846],
  [1.42, 2.275],
  [0.32, 2.377],
  [-0.74, 2.612],
  [-2.56, 2.409],
  [-3.28, 2.011],
  [-3.654, 1.217],
  [-4.192, 0.419],
];
const shore = edge.map((p) => 'vec2(' + p[0].toFixed(4) + ',' + p[1].toFixed(4) + ')').join(',');
s.set({
  title: 'The Headland',
  eyebrow: 'Coastal survey',
  accent: '#ffd095',
  sky: '#547988',
  horizon: '#132e40',
  clearFooter: true,
  sun: [-4.8, -6.1, 8.8],
  light: '#ffefd7',
  intensity: 1.21,
  ambient: 0.59,
  exposure: 1.04,
  metresPerUnit: 3,
  surface: `
    if (region==1. && N.z>.6) {
      const vec2 coast[${edge.length}]=vec2[](${shore});
      float dist=26.;
      vec2 uv=world.xy;
      for(int i=0;i<${edge.length};i++){
        vec2 a=coast[i],ab=coast[(i+1)%${edge.length}]-a;
        vec2 q=uv-a;
        dist=min(dist,length(q-ab*clamp(dot(q,ab)/dot(ab,ab),0.,1.)));
      }
      vec3 gust=vec3(uv*1.34,seconds*.27);
      float surge=noise(gust), ripple=noise(vec3(uv*vec2(6.,24.),seconds*.84));
      float breeze=noise(vec3(uv*vec2(2.,8.)+seconds*vec2(.43,.21),.15));
      float shallows=smoothstep(.04,2.45,dist+surge*.42+ripple*.14);
      float breaker=dist+.098*sin(4.1*seconds+uv.y*2.+2.*surge)+.328*(surge-.5);
      float foam=1.-smoothstep(.074,.229,abs(breaker-.19)+.12*(ripple-.5));
      color=mix(vec3(.066,.734,.704),vec3(.017,.286,.46),shallows);
      color+=vec3(.011,.154,.134)*(surge-.41)+.134*(breeze-.5);
      float wakes=sin(uv.x*6.+uv.y*26.+seconds*1.3+surge*10.+ripple);
      float flash=smoothstep(.63,.99,.38*ripple+.55*breeze+.13*wakes);
      color+=vec3(.71,.83,.82)*flash*(.5+.5*ripple);
      color=mix(color,vec3(.78,.972,.889),foam*(.45+.46*ripple));
      N=normalize(vec3(.085*(breeze-.5),.216*(ripple-.5),1.));
      roughness=.27+.41*foam;
      emission=.06+.15*flash;
      float dusk=1.-smoothstep(.56,1.19,intensity);
      color*=mix(vec3(1.),vec3(.88,.61,.81),dusk);
      float glimmer=exp(-pow(abs(uv.x+1.27+.31*uv.y),2.)*1.87)*(1.-smoothstep(-1.,.24,uv.y));
      color+=dusk*glimmer*vec3(.72,.25,.03)*(.44+.61*wakes+.63*ripple);
      emission+=dusk*glimmer*.39*max(wakes,0.);
    } else if(region==4.) {
      // A small, warm pool at the keeper's door after sunset.
      vec2 q=world.xy-vec2(.48,.302);
      emission+=max(0.,1.-intensity)*exp(-4.*dot(q,q))*1.4;
    } else if(region==2.) {
      float stain=1.-smoothstep(-.1,.54,world.z+.23*noise(local*3.6));
      color*=1.-stain*.46;
      color.g+=stain*.053;
    } else if(region==3.){
      float uneven=noise(vec3(world.xy*8.,world.z*1.7));
      color*=.91+.15*uneven;
    }
  `,
});
s.seed(412);
const rand = (a, b) => a + (b - a) * s.random();
const tau = Math.PI * 2,
  rad = tau / 360,
  polar = (r, a, z) => [r * Math.cos(a), r * Math.sin(a), z];
const chalk = { color: '#e4dbc3', grain: 0.53, pattern: 'stone', roughness: 0.79 };
const sandstone = { color: '#b89874', grain: 0.67, pattern: 'stone', roughness: 0.83 };
const oxide = { color: '#c94d2d', grain: 0.34, roughness: 0.54 };
const zinc = { color: '#205662', metal: 0.48, roughness: 0.36 };
const rail = { color: '#213543', metal: 0.42, roughness: 0.42 };
const brass = { color: '#db9950', metal: 0.68, roughness: 0.27 };
const timber = { color: '#925636', pattern: 'wood', grain: 0.68 };
const roof = { color: '#a73c27', grain: 0.36 };
const turf = { color: '#888748', roughness: 0.93, grain: 0.71, pattern: 'stone' };
const basalt = ['#676560', '#5e696a', '#686764', '#4d5d60', '#786d5e'];
const rock = () => ({
  color: basalt[Math.floor(rand(0, basalt.length))],
  grain: 0.84,
  pattern: 'stone',
  roughness: 0.93,
});
const cut = (x, y, r) => [
  [-x + r, -y],
  [x - r, -y],
  [x, -y + r],
  [x, y - r],
  [x - r, y],
  [-x + r, y],
  [-x, y - r],
  [-x, -y + r],
];
s.extrude('keel', cut(4.77, 3.41, 0.48), -0.633, -0.508, rail, { title: 'Contour base' });
s.extrude('fillet', cut(4.732, 3.372, 0.48), -0.514, -0.456, brass);
s.extrude('sea', cut(4.69, 3.33, 0.47), -0.46, 0, '#155266', {
  tag: 1,
  cast: false,
  title: 'Inshore water',
  note: 'The foamy part of the wave follows the vertices of the seawall.',
});
s.extrude('cliff', edge, -0.419, 0.889, rock(), { tag: 2, title: 'Rock shelf' });
s.extrude('lawn', edge, 0.876, 0.982, turf, { tag: 4, title: 'Terrace' });
for (let i = 0; i < edge.length; i++) {
  const a = edge[i],
    b = edge[(i + 1) % edge.length],
    dx = b[0] - a[0],
    dy = b[1] - a[1];
  const length = Math.hypot(dx, dy),
    bearing = Math.atan2(dy, dx) / rad,
    n = Math.ceil(length / 0.39);
  const where = (u, d, z) => [a[0] + u * dx + (dy * d) / length, a[1] + u * dy - (dx * d) / length, z];
  const key = 'wall-' + i + '-';
  for (let k = 0; k < n; k++) {
    const u = (k + 0.5) / n;
    const h = rand(0.718, 1.05);
    s.box(
      key + 'rock' + k,
      where(u, 0.037, h / 2 - 0.105),
      [length / n + 0.11, rand(0.21, 0.375), h],
      rock(),
      { bevel: 0.048, tag: 2, turn: [rand(-13, 12), rand(-6, 6), bearing + rand(-5, 5)] }
    );
    s.box(key + 'coping' + k, where(u, 0.012, 0.928), [length / n - 0.005, 0.193, 0.126], sandstone, {
      bevel: 0.019,
      turn: [0, 0, bearing],
    });
    if (i !== 7 && rand(0, 1) < 0.72) {
      for (let p = 0; p < 2; p++) {
        const r = rand(0.083, 0.293);
        const pt = where(u, rand(0.21, 0.39), rand(-0.036, 0.011));
        if (Math.abs(pt[0]) + r < 4.64)
          s.sphere(key + 'shore' + k + '-' + p, pt, [r, r * 0.792, r * rand(0.49, 1.39)], rock(), {
            tag: 2,
            segments: 7,
            rows: 4,
            crease: 0,
            turn: [11, 8, rand(0, 360)],
          });
      }
    }
  }
}
s.box('door-flagstone', [0.487, -0.004, 0.991], [0.397, 0.436, 0.043], sandstone, {
  tag: 4,
  bevel: 0.017,
});
// The keeper's walk is raised slightly above the turf.
for (let i = 0; i < 8; i++) {
  s.box(
    'walk-' + i,
    [-1.385 + i * 0.363, -0.413, 0.991],
    [0.351, 0.345, 0.047],
    i % 3 ? sandstone : chalk,
    { bevel: 0.018, turn: [0, 0, rand(-3, 3)] }
  );
}
const windows = [];
function pane(id, at, size) {
  windows.push(id);
  s.box(id, at, size, { color: '#2b686e', roughness: 0.17, metal: 0.52 }, { bevel: 0.006 });
}
s.group(
  'beacon',
  {
    at: [-1.471, 0.621, 0.982],
    title: 'Signal tower',
    note: 'The gallery bears on twelve radial brackets.',
  },
  () => {
    const course = (id, r0, r1, z, h, m) =>
      s.lathe(
        id,
        [0, 0, z],
        [
          [r0, 0],
          [r1, h],
        ],
        m,
        { segments: 44, tag: 3 }
      );
    course('bed', 0.903, 0.87, 0, 0.123, sandstone);
    course('foot', 0.816, 0.778, 0.122, 0.186, chalk);
    course('sole', 0.791, 0.791, 0.305, 0.086, rail);
    const radius = (z) => 0.759 - 0.091 * z;
    for (const [k, z, h, m] of [
      [0, 0.382, 0.71, chalk],
      [1, 1.092, 0.435, oxide],
      [2, 1.527, 0.64, chalk],
      [3, 2.167, 0.412, oxide],
      [4, 2.579, 0.219, chalk],
    ])
      course('drum-' + k, radius(z), radius(z + h), z, h, m);
    course('crown', 0.514, 0.666, 2.798, 0.155, sandstone);
    course('gallery', 0.782, 0.782, 2.951, 0.092, chalk);
    course('drip', 0.804, 0.804, 3.041, 0.034, rail);
    for (let i = 0; i < 12; i++) {
      const a = (i * tau) / 12;
      s.beam('strut-' + i, polar(0.483, a, 2.681), polar(0.729, a, 2.954), 0.074, 0.064, sandstone, {
        bevel: 0.009,
      });
    }
    for (let i = 0; i < 22; i++) {
      const a = (i * tau) / 22;
      s.rod('post-' + i, polar(0.735, a, 3.07), polar(0.735, a, 3.384), 0.014, rail, { segments: 7 });
    }
    for (const [i, z] of [3.198, 3.37].entries())
      s.ring('rail-' + i, [0, 0, z], 0.735, 0.016, rail, { segments: 66, sides: 6 });
    course('lantern-seat', 0.446, 0.446, 3.062, 0.123, oxide);
    course('light', 0.374, 0.374, 3.185, 0.534, { color: '#ffbd54', emit: 0.64, roughness: 0.22 });
    for (let i = 0; i < 10; i++) {
      const a = (i * tau) / 10;
      s.rod('iron-' + i, polar(0.382, a, 3.164), polar(0.382, a, 3.741), 0.025, rail, { segments: 8 });
    }
    for (const [j, z] of [3.214, 3.47, 3.69].entries())
      s.ring('rib-' + j, [0, 0, z], 0.389, 0.016, rail);
    s.lathe(
      'hood',
      [0, 0, 3.72],
      [
        [0.48, 0],
        [0.51, 0.033],
        [0.439, 0.082],
        [0.31, 0.22],
        [0.166, 0.295],
        [0.03, 0.381],
      ],
      zinc
    );
    s.ring('gutter', [0, 0, 3.767], 0.48, 0.029, brass);
    s.rod('spire', [0, 0, 4.013], [0, 0, 4.339], 0.031, brass, { end: 0.008 });
    s.sphere('copper-ball', [0, 0, 4.162], 0.065, brass);
    s.group('portal', { turn: [0, 0, 6] }, () => {
      const arch = (r, h) => [
        [-r, 0.104],
        [r, 0.104],
        ...Array.from({ length: 13 }, (_, i) => [
          r * Math.cos((i * Math.PI) / 12),
          h + r * Math.sin((i * Math.PI) / 12),
        ]),
      ];
      s.extrude('lintel', arch(0.222, 0.807), 0.59, 0.819, chalk, { turn: [90, 0, 0] });
      s.extrude('gate', arch(0.155, 0.796), 0.815, 0.84, zinc, { turn: [90, 0, 0] });
      s.ring('porthole', [0, -0.847, 0.73], 0.074, 0.012, brass, { axis: [0, 1, 0] });
      s.rod('glass', [0, -0.84, 0.73], [0, -0.849, 0.73], 0.067, rail);
      for (let j = 0; j < 2; j++)
        s.box('hinge-' + j, [-0.064, -0.856, 0.278 + 0.286 * j], [0.171, 0.018, 0.026], rail);
      s.sphere('latch', [0.096, -0.869, 0.439], 0.026, brass);
      s.box('stoop', [0, -0.885, 0.077], [0.479, 0.239, 0.136], sandstone, { bevel: 0.018 });
    });
    for (const [i, a, z] of [
      [0, -57, 1.59],
      [1, 67, 1.848],
      [2, 8, 2.337],
      [3, 156, 1.218],
      [4, 249, 1.79],
    ]) {
      s.group('reveal-' + i, { turn: [0, 0, a] }, () => {
        const d = radius(z);
        s.box('architrave-' + i, [0, -d, z], [0.22, 0.079, 0.321], sandstone, { bevel: 0.029 });
        pane('port-' + i, [0, -d - 0.047, z], [0.146, 0.031, 0.24]);
        s.box('mullion-' + i, [0, -d - 0.07, z], [0.017, 0.016, 0.25], rail);
        s.box('sill-' + i, [0, -d - 0.055, z - 0.145], [0.231, 0.09, 0.044], chalk, { bevel: 0.012 });
      });
    }
  }
);
s.group(
  'keeper',
  {
    at: [0.487, 1.086, 0.982],
    title: 'Keeper cottage',
    note: 'A gabled tile roof shelters the lamp room and brass stores.',
  },
  () => {
    s.box('eaves', [0, 0, 0.52], [1.783, 1.18, 1.04], chalk, { bevel: 0.021 });
    s.box('plaster-course', [0, 0, 0.082], [1.853, 1.213, 0.166], sandstone, { bevel: 0.015 });
    s.extrude(
      'gable',
      [
        [-0.59, 1.03],
        [0.59, 1.03],
        [0, 1.496],
      ],
      -0.892,
      0.892,
      chalk,
      { turn: [90, 0, 90] }
    );
    for (const side of [-1, 1]) {
      s.box('roof-' + side, [0, side * 0.329, 1.27], [2.025, 0.881, 0.072], roof, {
        turn: [-side * 38, 0, 0],
        bevel: 0.016,
      });
      for (let i = 0; i <= 20; i++) {
        const x = -0.99 + 0.099 * i;
        s.rod(
          'tile-' + side + '-' + i,
          [x, side * 0.678, 1.039],
          [x, 0, 1.565],
          0.029,
          i % 3 ? oxide : '#d65f38',
          { segments: 7 }
        );
      }
    }
    s.rod('ridge', [-1.04, 0, 1.561], [1.04, 0, 1.561], 0.061, oxide);
    s.box('chimney', [0.492, 0.149, 1.53], [0.24, 0.212, 0.71], chalk, { bevel: 0.009 });
    s.box('cowl', [0.492, 0.149, 1.894], [0.284, 0.256, 0.095], oxide, { bevel: 0.018 });
    s.box('door-frame', [0, -0.607, 0.4], [0.389, 0.087, 0.81], sandstone, { bevel: 0.021 });
    s.box('door', [0, -0.658, 0.37], [0.308, 0.034, 0.737], zinc, { bevel: 0.012 });
    s.sphere('knob', [0.084, -0.68, 0.367], 0.027, brass);
    s.box('step', [0, -0.762, 0.046], [0.477, 0.206, 0.095], chalk, { bevel: 0.012 });
    for (const sign of [-1, 1]) {
      const x = 0.541 * sign;
      s.box('case' + sign, [x, -0.598, 0.591], [0.312, 0.067, 0.416], rail);
      pane('window' + sign, [x, -0.632, 0.591], [0.251, 0.031, 0.347]);
      for (const j of [-1, 1])
        s.box('shutter' + j + '/' + sign, [x + 0.222 * j, -0.632, 0.591], [0.114, 0.036, 0.418], zinc, {
          bevel: 0.009,
        });
      s.box('bar' + sign, [x, -0.656, 0.591], [0.015, 0.015, 0.356], chalk);
      s.box('transom' + sign, [x, -0.656, 0.591], [0.256, 0.015, 0.015], chalk);
      s.box('cottage-sill' + sign, [x, -0.649, 0.361], [0.362, 0.109, 0.049], chalk);
      s.rod('gable-vent' + sign, [sign * 0.888, 0, 1.19], [sign * 0.91, 0, 1.19], 0.087, rail);
    }
  }
);
// Cut steps run from the platform down to the fixed timber jetty.
s.group('steps', { title: 'Landing stair' }, () => {
  for (let i = 0; i < 7; i++) {
    const top = 0.979 - 0.096 * i;
    s.box(
      'tread-' + i,
      [1.33, -0.731 - 0.194 * i, top / 2 - 0.029],
      [0.871, 0.204, top + 0.058],
      i % 2 ? sandstone : chalk,
      { bevel: 0.013 }
    );
  }
  for (const sign of [-1, 1]) {
    const x = 1.33 + sign * 0.396;
    for (const i of [0, 3, 6]) {
      const z = 0.979 - 0.096 * i,
        y = -0.731 - 0.194 * i;
      s.rod('stair-post-' + sign + '-' + i, [x, y, z - 0.034], [x, y, z + 0.324], 0.022, rail, {
        segments: 8,
      });
    }
    s.rod('handrail-' + sign, [x, -0.731, 1.303], [x, -1.895, 0.727], 0.028, zinc);
  }
});
s.group(
  'pier',
  {
    title: 'Landing stage',
    note: 'The vessel rises with the water while the landing stays on its piles.',
  },
  () => {
    for (const side of [-1, 1])
      s.box('bearer-' + side, [2.514, -2.342 + side * 0.27, 0.176], [3.25, 0.101, 0.1], timber, {
        bevel: 0.011,
      });
    for (let i = 0; i < 18; i++)
      s.box(
        'plank-' + i,
        [0.978 + i * 0.18, -2.342, 0.264],
        [0.172, 0.732, 0.088],
        i % 3 ? timber : '#ac7756',
        { bevel: 0.009 }
      );
    for (const side of [-1, 1])
      for (let i = 0; i < 5; i++) {
        const x = 1.014 + i * 0.725,
          y = -2.342 + side * 0.314;
        s.rod('pile-' + side + '-' + i, [x, y, -0.142], [x, y, 0.425], 0.064, timber, { segments: 10 });
        s.rod('band-' + side + '-' + i, [x, y, 0.339], [x, y, 0.387], 0.069, rail, { segments: 10 });
      }
    for (const i of [0, 1]) {
      s.box('crate-' + i, [2.181 + i * 0.327, -2.452, 0.466], [0.312, 0.326, 0.315], timber, {
        bevel: 0.013,
      });
      for (const k of [-1, 1])
        s.box(
          'strap-' + i + '-' + k,
          [2.181 + i * 0.327 + k * 0.111, -2.452, 0.467],
          [0.036, 0.332, 0.317],
          rail
        );
    }
    s.ring('lifering', [3.362, -2.342, 0.348], 0.185, 0.039, oxide, { segments: 28 });
  }
);
s.group(
  'skiff',
  { title: 'Survey launch', note: 'A shallow hull rolls gently around its center at the waterline.' },
  () => {
    const scale = [0.92, 2.06, 1];
    s.lathe(
      'hull',
      [0, 0, 0],
      [
        [0.2, -0.128],
        [0.321, -0.064],
        [0.396, 0.092],
        [0.391, 0.16],
        [0.35, 0.166],
        [0.296, 0.044],
      ],
      zinc,
      { closed: true, scale }
    );
    s.lathe(
      'stripe',
      [0, 0, 0],
      [
        [0.393, 0.076],
        [0.402, 0.124],
        [0.384, 0.124],
        [0.376, 0.076],
      ],
      chalk,
      { scale, closed: true }
    );
    s.lathe(
      'floorboards',
      [0, 0, 0],
      [
        [0.226, -0.067],
        [0.329, 0.075],
      ],
      timber,
      { scale }
    );
    s.lathe(
      'gunwale',
      [0, 0, 0],
      [
        [0.399, 0.136],
        [0.399, 0.177],
        [0.342, 0.177],
        [0.344, 0.136],
      ],
      oxide,
      { scale, closed: true }
    );
    for (const j of [-1, 0, 1])
      s.box('bench-' + j, [0, j * 0.364, 0.162], [j === 0 ? 0.66 : 0.577, 0.131, 0.049], timber, {
        bevel: 0.008,
      });
    for (const j of [-1, 1]) {
      s.rod('oar-' + j, [j * 0.141, -0.478, 0.199], [j * 0.13, 0.512, 0.199], 0.015, brass);
      s.sphere('blade-' + j, [j * 0.13, 0.544, 0.198], [0.048, 0.121, 0.012], timber);
    }
    s.ring('painter', [0, -0.758, 0.188], 0.036, 0.011, brass, { axis: [1, 0, 0] });
  }
);
s.rod('pole', [1.777, 1.313, 0.93], [1.777, 1.313, 2.484], 0.023, chalk, { end: 0.012 });
s.sphere('flag-top', [1.777, 1.313, 2.504], 0.039, brass);
s.group('flag', { at: [1.777, 1.313, 2.441] }, () => {
  s.mesh(
    'pennant',
    [
      [0, 0, 0],
      [0, 0, -0.219],
      [0.325, 0.061, -0.003],
      [0.325, 0.061, -0.147],
      [0.655, -0.06, -0.063],
    ],
    [
      [0, 1, 2],
      [1, 3, 2],
      [2, 3, 4],
    ],
    oxide,
    { open: true }
  );
});
for (const [i, [x, y, h]] of [
  [-3.4, -0.331, 1.306],
  [-3.1, 0.235, 1.863],
  [-3.332, 1.006, 1.554],
  [-2.691, 1.649, 1.132],
  [-2.226, 1.954, 1.423],
  [-0.858, 1.959, 0.808],
  [1.565, 0.464, 0.618],
  [0.641, 1.979, 0.818],
  [0.243, 2.064, 0.714],
  [-2.521, -0.861, 0.514],
].entries()) {
  s.rod('trunk-' + i, [x, y, 0.947], [x, y, 1 + h * 0.57], 0.057, timber, { end: 0.039, segments: 8 });
  for (let j = 0; j < 3; j++) {
    const v = h * (0.149 - 0.028 * j);
    s.sphere(
      'tree-' + i + '-' + j,
      [x + j * 0.037, y, 1 + h * (0.397 + 0.2 * j)],
      [v, v * 0.94, h * 0.328],
      ['#254f37', '#386444', '#587549'][j],
      { segments: 9, rows: 6, crease: 0, turn: [0, 4, j * 37] }
    );
  }
}
for (let i = 0; i < 108; i++) {
  const x = rand(-3.48, 0.15),
    y = rand(-1.02, -0.778);
  if (x > -2.37 && x < -1.01) continue;
  if (x > -0.87 || x < -3.46) continue;
  s.sphere(
    'mat-' + i,
    [x, y, 0.986],
    [0.087, 0.071, rand(0.051, 0.157)],
    i % 7 ? '#7b8a37' : '#e9a538',
    { segments: 6, rows: 4, crease: 0, turn: [7, 19, i * 13] }
  );
}
// Each span of the line follows the moving bow and the fixed mooring pile.
const lines = 8;
for (let i = 0; i < lines; i++)
  s.rod('line-' + i, [0, 0, -0.5], [0, 0, 0.5], 0.011, '#d3ab61', { segments: 6 });
function moor(level) {
  const a = s.point('skiff', [0, -0.758, 0.188]),
    b = [3.189, -2.028, 0.367];
  const point = (t) => [
    a[0] + (b[0] - a[0]) * t,
    a[1] + (b[1] - a[1]) * t,
    a[2] + (b[2] - a[2]) * t - (0.087 + level * 0.17) * Math.sin(Math.PI * t),
  ];
  for (let i = 0; i < lines; i++) {
    const p = point(i / lines),
      q = point((i + 1) / lines),
      d = s.math.minus(q, p),
      r = s.math.length(d);
    s.pose('line-' + i, {
      at: s.math.mid(p, q),
      scale: [1, 1, r + 0.002],
      turn: [0, Math.acos(d[2] / r) / rad, Math.atan2(d[1], d[0]) / rad],
    });
  }
}
let tide = 0;
s.onFrame((t) => {
  const level = tide + 0.015 * Math.sin(1.42 * t);
  s.pose('sea', { at: [0, 0, level], scale: [1, 1, (0.46 + level) / 0.46] });
  s.pose('skiff', {
    at: [3.264, -0.594 + 0.043 * Math.sin(t), level],
    turn: [2 * Math.sin(1.18 * t), 4.6 * Math.sin(1.67 * t), -13 + 1.9 * Math.sin(t)],
  });
  s.pose('flag', { turn: [0, -5 * Math.sin(t * 2.7), 14 + 14 * Math.sin(3.4 * t)] });
  moor(level);
});
s.action('Raise tide', (v, b) => {
  tide = tide ? 0 : 0.124;
  b.textContent = tide ? 'Lower tide' : 'Raise tide';
  v.setTime(v.time);
});
let dusk = false;
s.action('Dusk', (_, b) => {
  dusk = !dusk;
  b.textContent = dusk ? 'Daylight' : 'Dusk';
  s.set(
    dusk
      ? { sky: '#84443f', horizon: '#141e31', ambient: 0.21, intensity: 0.57, light: '#ff9861' }
      : { sky: '#547988', horizon: '#132e40', ambient: 0.59, intensity: 1.21, light: '#ffefd7' }
  );
  for (const id of windows)
    s.pose(id, {
      material: dusk
        ? { color: '#ff9c28', emit: 2.12 }
        : { color: '#2b686e', roughness: 0.17, metal: 0.52 },
    });
  s.pose('light', { material: { color: '#ffbd54', emit: dusk ? 3.78 : 0.64, roughness: 0.22 } });
});
s.view('coast', 'Headland', {
  target: [0, 0, 0.854],
  yaw: 23,
  pitch: 29,
  distance: 22.6,
  fov: 43,
  compact: 0.74,
});
s.view('entry', 'Landing', {
  target: [0.79, -0.61, 0.89],
  yaw: -30,
  pitch: 21,
  distance: 8.56,
  fov: 45,
});
s.view('lantern', 'Light', {
  target: [-1.471, 0.621, 3.702],
  yaw: 61,
  pitch: 19,
  distance: 7.06,
  fov: 43,
});
s.view('plan', 'Chart', { yaw: 0, pitch: 90, target: [0, 0, 0], span: 15.23, compact: 0.714 });
s.test('Stair meets the pier', () => {
  const landing = s.bounds('plank-0'),
    last = s.bounds('tread-6');
  s.expect(Math.abs(last.hi[2] - landing.hi[2] - 0.095) < 0.005, 'Step height');
  s.expect(Math.abs(last.lo[1] - landing.hi[1]) < 0.022, 'Landing gap');
});
s.test('Beacon on the terrace', () => {
  const hit = s.firstHit({ o: [-1.471, 0.621, 1.32], d: [0, 0, -1] }, (n) => n.id === 'lawn');
  s.expect(hit && Math.abs(hit.point[2] - s.bounds('bed').lo[2]) < 1e-5, 'Tower floats');
});
