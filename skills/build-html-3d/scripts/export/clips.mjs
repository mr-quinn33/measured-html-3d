import { load, resource, digest } from '../source.mjs';

const dot = (a, b) => a.reduce((sum, x, i) => sum + x * b[i], 0);
const unit = a => {
  const size = Math.hypot(...a);
  if (!size || !Number.isFinite(size)) throw Error('Invalid clip basis');
  return a.map(x => x / size);
};

// Column-major local matrices. Choose the largest quaternion component first
// to avoid dividing by near-zero w around a half turn.
export function decompose(m) {
  if (m.length !== 16 || !m.every(Number.isFinite) || m[3] || m[7] || m[11] || m[15] !== 1) {
    throw Error('Invalid clip transform');
  }
  const cols = [0, 4, 8].map(i => [...m.slice(i, i + 3)]);
  const scale = cols.map(c => Math.hypot(...c));
  const [[a,d,g],[b,e,h],[c,f,i]] = cols.map(unit);
  if (Math.abs(a*(e*i-f*h) - b*(d*i-f*g) + c*(d*h-e*g) - 1) > 1e-12) {
    throw Error('Clip transforms cannot contain shear or reflection');
  }
  const rows = [
    [1+a-e-i, b+d, c+g, h-f],
    [b+d, 1-a+e-i, f+h, c-g],
    [c+g, f+h, 1-a-e+i, d-b],
    [h-f, c-g, d-b, 1+a+e+i],
  ];
  const diagonal = rows.map((row, j) => row[j]);
  const rotation = unit(rows[diagonal.indexOf(Math.max(...diagonal))]);
  return { translation: [...m.slice(12, 15)], rotation, scale };
}

function interpolate(a, b, t, rotation) {
  if (!rotation) return a.map((x, i) => x + (b[i] - x) * t);
  const angle = Math.acos(Math.min(1, dot(a, b)));
  if (angle < 1e-8) return a;
  return unit(a.map((x, i) => x * Math.sin((1-t)*angle) + b[i] * Math.sin(t*angle)));
}

// Split at worst sample error. Keep spans under half a revolution so a
// shortest-arc player cannot reverse a reduced sequence of rotations.
function reduce(times, values, path, interpolation, tolerance) {
  const rotation = path === 'rotation';
  const keep = new Set([0, times.length - 1]);
  const stack = [[0, times.length - 1]];
  while (stack.length) {
    const [lo, hi] = stack.pop();
    if (hi <= lo + 1) continue;
    const a = values[lo], b = values[hi];
    let split = -1, worst = tolerance;
    if (rotation && dot(a, b) <= 1e-6) split = Math.floor((lo + hi) / 2);
    else for (let j = lo + 1; j < hi; j++) {
      const t = (times[j] - times[lo]) / (times[hi] - times[lo]);
      const expected = interpolation === 'STEP' ? a : interpolate(a, b, t, rotation);
      const error = Math.hypot(...expected.map((x, k) => x - values[j][k]));
      if (error > worst) {
        worst = error;
        split = j;
      }
    }
    if (split !== -1) {
      keep.add(split);
      stack.push([lo, split], [split, hi]);
    }
  }
  const indices = [...keep].sort((a, b) => a - b);
  return { times: indices.map(i => times[i]), values: indices.map(i => values[i]) };
}

export function sampleClip(source, {
  name = 'Motion', start = 0, duration = 2, fps = 30, loop = false,
  interpolation = 'LINEAR', tolerance = 1e-6, replay = false,
} = {}) {
  if (typeof name !== 'string' || !name.trim() || typeof loop !== 'boolean' ||
      typeof replay !== 'boolean' || !['LINEAR', 'STEP'].includes(interpolation) ||
      ![start, duration, fps, tolerance].every(Number.isFinite) ||
      start < 0 || duration <= 0 || fps <= 0 || tolerance < 0 || tolerance > 0.01 ||
      (start + duration) * fps > 100000 || !(start + duration > start)) {
    throw Error('Invalid clip settings or sample budget exceeded');
  }
  const s = load(source);
  if (!s.hooks.frame) throw Error('No rigid animation callback');
  const bundled = ['starter', 'orrery'].some(id => resource('assets/examples/' + id + '.js') === source);
  if (!replay && !bundled && s.config.seekable !== true) {
    throw Error('Stateful animation or simulation requires fixed-step replay instructions');
  }
  const losses = [];
  if (s.actions.length || s.hooks.pick || s.hooks.key) losses.push('Interaction omitted from rigid clip');
  if (s.config.live || s.config.surface) losses.push('Shader effects omitted from rigid clip');
  if (replay) losses.push('Simulation sampled by fixed-step replay, runtime behavior omitted');

  const nodes = [...s.nodes.values()];
  // Mirror the snapshot's inclusion rule. Empty groups cannot be targets.
  const visible = new Set();
  for (const draw of s.draws) if (draw.shown)
    for (let p = draw; p && !visible.has(p); p = p.parent) visible.add(p);
  const meshes = [...new Set(s.draws.map(n => n.mesh))];
  const fingerprint = mesh => digest(mesh.data) + digest(mesh.indices);
  const hashes = meshes.map(fingerprint);
  const state = nodes.map(n => ({
    parent: n.parent, mesh: n.mesh, shown: n.shown, mat: JSON.stringify(n.mat),
    rest: decompose(n.local), samples: [],
  }));
  const times = [];
  let previous = 0;
  function advance(t) {
    if (t > 0) s.animate(t, replay ? t - previous : 0);
    previous = t;
    if (s.nodes.size !== nodes.length || meshes.some((m, i) => fingerprint(m) !== hashes[i])) {
      throw Error('Animated topology or deformation unsupported');
    }
    for (const [i, n] of nodes.entries()) {
      const saved = state[i];
      if (s.nodes.get(n.id) !== n || n.parent !== saved.parent || n.mesh !== saved.mesh ||
          n.shown !== saved.shown || JSON.stringify(n.mat) !== saved.mat) {
        throw Error('Animated topology, visibility or material unsupported');
      }
    }
  }
  if (replay) for (let i = 1; i / fps < start; i++) advance(i / fps);
  for (let j = 0; ; j++) {
    const offset = Math.min(j / fps, duration);
    if (j && Math.fround(offset) === Math.fround(times.at(-1))) {
      throw Error('Clip times collide at float32 precision');
    }
    times.push(offset);
    advance(start + offset);
    for (const [i, n] of nodes.entries()) {
      const { samples } = state[i];
      const trs = decompose(n.local);
      if (samples.length && dot(samples.at(-1).rotation, trs.rotation) < 0) {
        trs.rotation = trs.rotation.map(x => -x);
      }
      samples.push(trs);
    }
    if (offset === duration) break;
  }
  const tracks = [];
  for (const [i, { rest, samples }] of state.entries()) {
    if (!visible.has(nodes[i])) continue;
    for (const path of Object.keys(rest)) {
      const values = samples.map(trs => trs[path]);
      if (values.every(v => v.every((x, k) => Math.abs(x - rest[path][k]) <= Math.min(1e-12, tolerance)))) continue;
      tracks.push({ id: nodes[i].id, path, ...reduce(times, values, path, interpolation, tolerance) });
    }
  }
  if (!tracks.length) throw Error('No rigid motion sampled');
  return { name, start, duration, fps, loop, interpolation, tolerance, tracks, losses };
}
