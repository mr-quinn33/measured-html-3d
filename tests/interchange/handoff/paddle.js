// Desktop semaphore. Distances are centimetres. The arm turns about its axle.
s.set({
  title: 'Desktop semaphore', seekable: true, sourceUnit: 'cm', metresPerUnit: 0.01,
  layers: { dial: ['graduations'] },
  description: 'The pointer and blade share an axle. Toggle the 15° marks to read the angle.',
  accent: '#ffbb61',
});
const ink = { color: '#203242', roughness: 0.45, metal: 0.32 };
const enamel = { color: '#14777b', roughness: 0.33, metal: 0.16 };
const brass = { color: '#e7ad61', roughness: 0.36, metal: 0.68 };
const ivory = { color: '#feefc0', roughness: 0.4 };
const pivot = [-6, 0, 5.5];
const angle = t => 30 - 14 * Math.cos(Math.PI * t);
const profile = [[-2.8,-3.9], [2.8,-3.9], [1.9,0.5], [1.4,1.45], [0.75,1.9],
  [-0.75,1.9], [-1.4,1.45], [-1.9,0.5]];

s.group('stand', { at: [1.25,-0.75,0], turn: [0,0,14] }, () => {
  s.box('foot', [0,0,0.3], [24,9,0.6], ink, { bevel: 0.2 });
  s.box('reveal', [0,0,0.7], [23.6,8.6,0.2], brass, { bevel: 0.06 });
  s.box('deck', [0,0,1.2], [23.6,8.6,0.8], enamel, { bevel: 0.22 });
  for (const [side, y] of [['front',-2.25], ['back',2.25]]) {
    s.extrude('bearing-' + side, profile, -0.5, 0.5, brass, { at: [-6,y,5.5], turn: [90,0,0] });
  }
  s.rod('dial-face', [-6,-2.95,5.5], [-6,-2.75,5.5], 1.84, ink, { segments: 48 });
  s.rod('axle', [-6,-3.3,5.5], [-6,3.3,5.5], 0.55, brass, { segments: 32 });
  s.group('graduations', { at: [-6,-2.99,5.5], visible: false }, () => {
    for (let i = 0; i <= 6; i++) {
      const a = i * 15 * s.math.DEG;
      s.box('tick-' + i, [1.47*Math.cos(a),0,1.47*Math.sin(a)],
        [i % 2 ? 0.26 : 0.48,0.08,0.105], ivory, { turn: [0,-15*i,0] });
    }
  });
  s.group('hinge', { at: pivot }, () => {
    s.extrude('blade', [[-1.4,-0.8], [0,-1.25], [3,-1.25], [4,-2], [14,-2],
      [14,2], [4,2], [3,1.25], [0,1.25], [-1.4,0.8]], -0.75, 0.75, enamel,
      { turn: [90,0,0], title: 'Blade' });
    s.extrude('pointer', [[-0.2,-0.14],[1.5,0],[-0.2,0.14]], -0.08, 0.08, '#ef5b37',
      { at: [0,-3.38,0], turn: [90,0,0] });
  });
  // This setup aid is never in the named layer.
  s.box('calibration', [5,0,3.6], [4,4,4], '#ff00ff', { visible: false });
});

s.onFrame(t => s.pose('hinge', { turn: [0,-angle(t),0] }));
const marked = () => s.node('graduations').visible;
s.action('15° marks', () => s.pose('graduations', { visible: !marked() }), { pressed: marked });
s.view('fixed', 'Elevation', {
  target: [1.25,-0.75,8], yaw: 14, pitch: 0, span: 35.5, compact: 0.89, distance: 48, aspect: 1.5,
});
s.view('oblique', 'Oblique', {
  target: [1.25,-0.75,5.15], yaw: 50, pitch: 22, fov: 45, compact: 0.89, distance: 53, aspect: 1.5,
});
s.test('The bearings share a shaft and sit on the deck', () => {
  for (const side of ['front', 'back']) {
    const id = 'bearing-' + side;
    s.expect(Math.abs(s.bounds(id).lo[2] - s.bounds('deck').hi[2]) < 1e-8, 'Floating bearing');
    const centre = s.point(id), axis = s.math.minus(s.point('axle', [0,0,1]), s.point('axle'));
    s.expect(s.math.length(s.math.cross(axis, s.math.minus(centre, s.point('axle')))) < 1e-8,
      'Detached hinge');
  }
});
s.test('The pointer turns with the blade around a fixed axle', () => {
  const axis = s.point('axle'), base = s.point('hinge');
  s.expect(s.math.length(s.math.minus(axis, base)) < 1e-8, 'Off-axis pivot');
  const blade = s.math.minus(s.point('blade', [14,0,0]), base);
  const pointer = s.math.minus(s.point('pointer', [1,0,0]), s.point('pointer'));
  s.expect(s.math.length(s.math.minus(blade, s.math.times(pointer,14))) < 1e-8, 'Pointer slipped');
});
