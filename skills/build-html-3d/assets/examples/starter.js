// Scene body. Distances share one unit. Positive Z points up. Rotations use degrees.
s.set({ clearFooter: true, title: 'Datum', eyebrow: 'Form study', accent: '#ffbd7c' });
const enamel = { color: '#17687a', roughness: 0.31, metal: 0.26 };
const brass = { color: '#dc9f55', metal: 0.82, roughness: 0.29 };
s.box('base', [0, 0, 0.12], [3.9, 2.65, 0.24], enamel, { bevel: 0.065, title: 'Base' });
for (const side of [-1, 1]) {
  const x = side * 1.25;
  s.box('upright' + side, [x, 0, 1.15], [0.24, 0.46, 1.82], enamel, { bevel: 0.026 });
  s.rod('cap' + side, [x, 0, 2.06], [x, 0, 2.14], 0.109, brass);
}
s.rod('axle', [-1.47, 0, 1.48], [1.47, 0, 1.48], 0.071, brass);
s.group('weight', { at: [0, 0, 1.48], title: 'Pendulum' }, () => {
  s.rod('stem', [0, 0, 0], [0, 0, -0.73], 0.047, brass);
  s.sphere('bob', [0, 0, -0.73], 0.32, brass, { segments: 48, rows: 24 });
});
s.onFrame((t) => s.pose('weight', { turn: [29 * Math.sin(2.8 * t), 0, 0] }));
s.view('front', 'Overview', { yaw: 34, pitch: 21, padding: 1.28 });
s.view('end', 'Elevation', { yaw: 0, pitch: 0, span: 'auto', padding: 1.43 });
s.test('Both uprights meet the base', () => {
  for (const side of [-1, 1])
    s.expect(Math.abs(s.bounds('upright' + side).lo[2] - s.bounds('base').hi[2]) < 1e-8, 'Check feet');
});
