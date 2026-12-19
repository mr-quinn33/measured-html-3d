// Synthetic sampled field. Replace the two grids to visualize your own observations.
const cols = 19,
  rows = 13,
  gap = 0.385,
  height = 2.46;
const field = (i, j, shift) => {
  const bell = (x, y, w, h) => Math.exp(-0.5 * (((i - x) / w) ** 2 + ((j - y) / h) ** 2));
  const value =
    4 +
    83 * bell(5 + shift * 4, 7 - shift, 2.04, 2.38) +
    63 * bell(13, 3.8 + shift * 3, 2.81, 1.57) +
    33 * bell(14 - shift, 10, 1.69, 1.07) +
    5 * (1 + Math.sin(0.83 * i + 0.4 * j));
  return Math.min(100, Math.round(value));
};
const sites = Array.from({ length: cols * rows }, (_, i) => {
  const x = i % cols,
    y = Math.floor(i / cols);
  return {
    x,
    y,
    id: 'sample-' + i,
    at: [(x - (cols - 1) * 0.5) * gap, (y - (rows - 1) * 0.5) * gap],
    values: [field(x, y, 0), field(x, y, 1)],
  };
});
let layer = 0;
function value(k) {
  return sites[k].values[layer];
}
function peak() {
  return sites.reduce((best, _, k) => (value(k) > value(best) ? k : best), 0);
}
let current = peak();
s.set({
  clearFooter: true,
  title: 'Signal Field',
  eyebrow: 'Synthetic data  /  ' + sites.length + ' samples',
  pickHelp: 'Select a sample or navigate with W A S D. Height shows amplitude.',
  description: 'Select a column or use W A S D. Height and color show amplitude from 0 to 100.',
  sky: '#182135',
  horizon: '#080e1e',
  sun: [-4, -2, 8],
  light: '#d7efff',
  shadows: 1024,
  accent: '#7ee6dd',
  ambient: 0.49,
  intensity: 0.78,
  exposure: 1.12,
  surface: `
    if (region==1.) {
      color*=.76+.25*smoothstep(-.5,.5,local.z);
      emission+=.19*smoothstep(.42,.48,local.z);
    }
  `,
});
const frame = [cols * gap + 0.367, rows * gap + 0.367, 0.204];
s.box(
  'housing',
  [0, 0, -0.112],
  frame,
  { color: '#243454', metal: 0.57 },
  { bevel: 0.081, pick: false }
);
s.box('mask', [0, 0, -0.014], [cols * gap + 0.17, rows * gap + 0.17, 0.028], '#101629', {
  bevel: 0.012,
  pick: false,
});
for (let i = 0; i < cols; i++) {
  const x = sites[i].at[0];
  s.box(
    'tick-' + i,
    [x, (-rows * gap) / 2 - 0.132, -0.008],
    [0.014, i % 3 === 0 ? 0.085 : 0.051, 0.014],
    '#a8c7cc',
    { pick: false }
  );
}
const ramp = [
  [32, 65, 124],
  [27, 155, 181],
  [36, 206, 178],
  [245, 209, 100],
  [254, 103, 82],
];
function shade(v) {
  const t = ((ramp.length - 1) * v) / 100;
  const n = Math.min(ramp.length - 2, Math.floor(t));
  return (
    '#' +
    ramp[n]
      .map((c, j) =>
        Math.round(c + (ramp[n + 1][j] - c) * (t - n))
          .toString(16)
          .padStart(2, '0')
      )
      .join('')
  );
}
function attributes(i) {
  const h = (value(i) * height) / 100;
  return {
    at: [...sites[i].at, h * 0.5],
    scale: [gap * 0.87, gap * 0.87, h],
    material: { color: shade(value(i)), roughness: 0.57, emit: i === current ? 0.37 : 0.044 },
  };
}
for (const [i, site] of sites.entries()) {
  const a = attributes(i);
  // Every column reuses one local mesh, including after the data changes.
  s.box(site.id, a.at, [1, 1, 1], a.material, { bevel: 0.024, scale: a.scale, tag: 1 });
}
s.group('cursor', { at: [0, 0, 0] }, () => {
  s.ring(
    'locator',
    [0, 0, 0.024],
    0.117,
    0.018,
    { color: '#fffbe5', emit: 1.3 },
    { pick: false, segments: 20, sides: 6 }
  );
});
function caption() {
  const p = sites[current];
  return (
    String.fromCharCode(65 + p.x) +
    (p.y + 1) +
    '   /   ' +
    value(current) +
    '   /   Set ' +
    (layer ? 'B' : 'A')
  );
}
s.label('cursor', [0, 0, 0.1], caption);
function select(k) {
  const last = current;
  current = k;
  s.pose(sites[last].id, attributes(last));
  s.pose(sites[k].id, attributes(k));
  s.pose('cursor', { at: [...sites[k].at, (value(k) * height) / 100] });
}
select(current);
s.onPick((hit) => {
  if (hit && hit.id.startsWith('sample-')) select(Number(hit.id.slice(7)));
  return true;
});
s.onKey((event) => {
  const step = { w: [0, 1], a: [-1, 0], s: [0, -1], d: [1, 0] }[event.key.toLowerCase()];
  if (!step) return false;
  const { x, y } = sites[current];
  select(s.math.clamp(x + step[0], 0, cols - 1) + cols * s.math.clamp(y + step[1], 0, rows - 1));
  return true;
});
s.action('Show set B', (_, button) => {
  layer = 1 - layer;
  for (const [i, site] of sites.entries()) s.pose(site.id, attributes(i));
  select(current);
  button.textContent = layer ? 'Show set A' : 'Show set B';
});
s.action('Find peak', () => select(peak()));
s.view('surface', 'Field', {
  target: [0, 0, 0.34],
  yaw: 34,
  pitch: 34,
  distance: 18.56,
  fov: 43,
  compact: 0.738,
});
s.view('map', 'Map', { target: [0, 0, 0], yaw: 0, pitch: 90, span: 12.72, compact: 0.71 });
s.view('profile', 'Profile', { target: [0, 0, 1.13], yaw: 0, pitch: 0, span: 10.17, compact: 0.81 });
s.test('Every value has a positive height on the fixed scale', () => {
  s.expect(
    sites.every((site) => site.values.every((v) => v > 0 && v <= 100)),
    'Out-of-range sample'
  );
});
s.test('Selected bar is pickable through its map coordinates', () => {
  const cam = s.camera('map', 820, 620);
  const [x, y] = cam.project(s.point('cursor'));
  const hit = s.firstHit(cam.ray(x, y), (p) => p.pick);
  s.expect(hit?.id === sites[current].id, 'The selected map sample was obscured');
});
