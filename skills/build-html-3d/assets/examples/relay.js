// Twenty quarter-turn switches. A wire conducts only when both ends match.
const cols = 5,
  rows = 4,
  total = cols * rows,
  source = 5;
const vectors = [
  [1, 0],
  [0, 1],
  [-1, 0],
  [0, -1],
];
const ids = Array.from({ length: total }, (_, i) => i);
const position = (i) => [(i % cols) - 2, Math.floor(i / cols) - 1.5];
const network = ids.map(() => new Set());
function adjacent(i, d) {
  const x = (i % cols) + vectors[d][0],
    y = Math.floor(i / cols) + vectors[d][1];
  return x < 0 || x >= cols || y < 0 || y >= rows ? -1 : x + cols * y;
}
// Describe the connected mechanism once. Geometry, power and click tests share its ports.
for (const [i, j] of [
  [5, 6],
  [6, 7],
  [6, 1],
  [1, 0],
  [1, 2],
  [7, 12],
  [7, 8],
  [8, 3],
  [3, 4],
  [8, 9],
  [9, 14],
  [14, 19],
  [19, 18],
  [12, 11],
  [11, 10],
  [10, 15],
  [11, 16],
  [16, 17],
  [13, 18],
]) {
  const d = vectors.findIndex((_, a) => adjacent(i, a) === j);
  s.expect(d >= 0, 'Non-neighbor in the circuit');
  network[i].add(d);
  network[j].add((d + 2) % 4);
}
network[source].add(2);
function power(q) {
  const pin = (i, d) => network[i].has((d + q[i]) % 4);
  const lit = new Set();
  if (!pin(source, 2)) return lit;
  const queue = [source];
  lit.add(source);
  while (queue.length) {
    const i = queue.pop();
    for (let d = 0; d < 4; d++) {
      const j = adjacent(i, d);
      if (j === -1 || lit.has(j) || !pin(i, d) || !pin(j, (d + 2) % 4)) continue;
      lit.add(j);
      queue.push(j);
    }
  }
  return lit;
}
const start = [1, 0, 3, 2, 1, 0, 0, 1, 3, 1, 2, 1, 3, 0, 2, 1, 2, 0, 3, 1];
let q = [...start],
  history = [],
  cursor = 7,
  lit = power(q);
s.set({
  title: 'Relay',
  eyebrow: 'Circuit puzzle',
  accent: '#ffc765',
  clearFooter: true,
  description: 'Turn the dials to light every wire.',
  pickHelp: 'Click a dial to rotate it. Move the ring with W A S D and turn with Enter.',
  status: () =>
    (lit.size === total ? 'Circuit complete' : lit.size + ' / ' + total + ' lit') +
    '   /   ' +
    history.length +
    ' turns',
  sky: '#15292e',
  horizon: '#070e15',
  sun: [-4, -3, 9],
  ambient: 0.53,
  intensity: 1.08,
});
const body = { color: '#14424a', metal: 0.35, roughness: 0.41 };
const dark = { color: '#0f1b24', metal: 0.44, roughness: 0.33 };
const brass = { color: '#c49358', metal: 0.83, roughness: 0.28 };
const dim = { color: '#80a7ae', metal: 0.6, roughness: 0.37 };
const glow = { color: '#ff9b20', metal: 0.18, roughness: 0.36, emit: 1.56 };
const lamp = { color: '#ffe694', emit: 1.42 };
const win = { color: '#69e9b0', emit: 1.55 };
const housing = { pick: false, bevel: 0.12 };
s.box('shell', [0, 0, -0.296], [5.77, 4.64, 0.643], body, housing);
s.box('trim', [0, 0, -0.148], [5.795, 4.665, 0.071], brass, { bevel: 0.022, pick: false });
s.box('deck', [0, 0, 0.028], [5.44, 4.346, 0.094], dark, { bevel: 0.036, pick: false });
for (const x of [-2.698, 2.698])
  for (const y of [-2.128, 2.128]) {
    const key = x + '/' + y;
    s.rod('screw' + key, [x, y, 0.033], [x, y, 0.098], 0.064, brass, { pick: false });
    s.box('slot' + key, [x, y, 0.099], [0.083, 0.022, 0.006], dark, { pick: false, turn: [0, 0, 37] });
  }
const pinHeight = 0.198;
s.box('inlet', [-2.698, -0.5, 0.122], [0.548, 0.138, 0.16], glow, { bevel: 0.021, pick: false });
for (const i of ids) {
  const [x, y] = position(i);
  s.group('switch-' + i, { at: [x, y, 0] }, () => {
    s.box('socket-' + i, [0, 0, 0.091], [0.972, 0.972, 0.104], body, { bevel: 0.039 });
    s.ring('lip-' + i, [0, 0, 0.149], 0.421, 0.026, brass, { segments: 40, sides: 6 });
    s.rod('dial-' + i, [0, 0, 0.102], [0, 0, 0.181], 0.395, dark, { segments: 40 });
    s.group('rotary-' + i, () => {
      for (const d of network[i]) {
        const [a, b] = vectors[d];
        s.box('wire-' + i + '-' + d, [a * 0.248, b * 0.248, pinHeight], [0.491, 0.084, 0.051], dim, {
          bevel: 0.014,
          turn: [0, 0, 90 * d],
        });
        s.rod(
          'contact-' + i + '-' + d,
          [a * 0.347, b * 0.347, 0.217],
          [a * 0.347, b * 0.347, 0.23],
          0.034,
          brass,
          { segments: 12 }
        );
      }
    });
    s.rod('node-' + i, [0, 0, 0.168], [0, 0, 0.24], 0.146, brass, { segments: 24 });
    s.sphere('led-' + i, [0, 0, 0.239], [0.101, 0.101, 0.042], dark, { segments: 20, rows: 8 });
  });
}
s.ring('cursor', [0, 0, 0], 0.447, 0.013, { color: '#9ee9da', emit: 0.67 }, { pick: false });
function refresh() {
  lit = power(q);
  for (const i of ids) {
    const on = lit.has(i),
      live = lit.size === total ? win : glow;
    s.pose('rotary-' + i, { turn: [0, 0, -90 * q[i]] });
    for (const d of network[i]) s.pose('wire-' + i + '-' + d, { material: on ? live : dim });
    s.pose('led-' + i, { material: on ? (lit.size === total ? win : lamp) : body });
  }
  s.pose('cursor', { at: [...position(cursor), 0.18], visible: lit.size < total });
}
function turn(i) {
  if (lit.size === total) return;
  cursor = i;
  history.push(i);
  q[i] = (q[i] + 1) % 4;
  refresh();
}
refresh();
s.onPick((hit) => {
  if (hit)
    for (const i of ids)
      if (s.inside(hit.part, 'switch-' + i)) {
        turn(i);
        break;
      }
  return true;
});
s.onKey((event) => {
  const key = event.key.toLowerCase();
  if (key === 'enter') {
    turn(cursor);
    return true;
  }
  const d = ['d', 'w', 'a', 's'].indexOf(key);
  if (d < 0) return false;
  const j = adjacent(cursor, d);
  if (j >= 0) {
    cursor = j;
    refresh();
  }
  return true;
});
s.action('Undo', () => {
  if (!history.length) return;
  cursor = history.pop();
  q[cursor] = (q[cursor] + 3) % 4;
  refresh();
});
s.action('Reset', () => {
  q = [...start];
  history = [];
  cursor = 7;
  refresh();
});
s.view('board', 'Board', {
  yaw: 0,
  pitch: 66,
  target: [0, 0, -0.147],
  fov: 37,
  distance: 14.86,
  compact: 0.696,
});
s.view('top', 'Overhead', { yaw: 0, pitch: 90, target: [0, 0, 0], span: 10.62, compact: 0.66 });
s.view('rake', 'Raking light', {
  yaw: 38,
  pitch: 30,
  target: [0, 0, -0.17],
  fov: 43,
  distance: 13.6,
  compact: 0.82,
});
s.test('Every dial has an unobstructed center', () => {
  for (const name of ['board', 'top', 'rake']) {
    const cam = s.camera(name);
    for (const i of ids) {
      const [x, y] = cam.project(s.point('led-' + i));
      const hit = s.firstHit(cam.ray(x, y), (n) => n.pick);
      s.expect(hit && s.inside(hit.part, 'switch-' + i), 'Check switch ' + i + ' in ' + name);
      const [u, v] = position(i);
      const patch = [
        [-1, -1],
        [1, -1],
        [1, 1],
        [-1, 1],
      ].map(([a, b]) => [u + 0.08 * a, v + 0.08 * b, 0.284]);
      s.expect(s.region(cam, patch).clear, 'An object covers the face of switch ' + i);
    }
  }
});
s.test('The initial puzzle is unsolved and reversible to a connected tree', () => {
  s.expect(power(start).size > 0 && power(start).size < total, 'Bad starting layout');
  s.expect(power(ids.map(() => 0)).size === total, 'Unreachable switch');
});
