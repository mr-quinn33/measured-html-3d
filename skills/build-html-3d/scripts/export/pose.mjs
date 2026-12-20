import { load, tools } from '../source.mjs';

// Copy only the renderer's input fields. Never serialize author callbacks or state.
function fields(source, names) {
  return JSON.parse(JSON.stringify(
    Object.fromEntries(names.split(' ').map((k) => [k, source[k]])),
    (_, value) => {
      if (typeof value === 'number' && !Number.isFinite(value)) throw Error('Nonfinite scene value');
      return value;
    }
  ));
}

function matrix(node) {
  const m = [...node.world];
  const det = m[0] * (m[5] * m[10] - m[6] * m[9])
    - m[4] * (m[1] * m[10] - m[2] * m[9])
    + m[8] * (m[1] * m[6] - m[2] * m[5]);
  if (m.length !== 16 || !m.every(Number.isFinite) || m[3] || m[7] || m[11] || m[15] !== 1
    || !Number.isFinite(det) || det <= 0) throw Error('Invalid world transform');
  return m;
}

export function snapshot(source, { time = 0, part = null, exclude = [], onPose } = {}) {
  if (!Number.isFinite(time) || time < 0) throw Error('Expected nonnegative time in seconds');
  const scene = load(source); // Already evaluated the initial frame once.
  const losses = [], lossClasses = [];
  function note(kind, message) {
    losses.push(message);
    lossClasses.push(kind);
  }
  if (scene.hooks.frame || scene.config.live) {
    if (scene.config.seekable !== true) {
      if (time) throw Error('Replay unavailable. Use time zero or declare an absolute-time design seekable.');
      note('omission', 'Replay unavailable for this animation. Initial pose only.');
    } else if (time) scene.animate(time, 0);
    note('omission', 'Motion frozen at the selected time.');
  } else if (time) throw Error('Nonzero time requires a seekable onFrame or live shader');
  if (scene.actions.length || scene.hooks.pick || scene.hooks.key) note('omission', 'Interactions omitted.');
  note('precision', 'Geometry uses the viewer’s float32 vertex samples.');

  const { metresPerUnit = 1, sourceUnit } = scene.config;
  const units = new Map([['m', 1], ['cm', 0.01], ['mm', 0.001]]);
  if (!Number.isFinite(metresPerUnit) || metresPerUnit <= 0 ||
      (sourceUnit !== undefined && units.get(sourceUnit) !== metresPerUnit)) {
    throw Error('Invalid or contradictory source units');
  }
  if (part !== null && !scene.nodes.has(part)) throw Error('Unknown part ' + part);
  for (const id of exclude)
    if (!scene.nodes.has(id)) throw Error('Unknown exclusion. Check the IDs supplied to --exclude.');
  const included = new Set();
  for (const node of scene.draws) {
    if (!node.shown || (part !== null && !scene.inside(node, part))) continue;
    if (exclude.length && exclude.some(id => scene.inside(node, id))) continue;
    for (let n = node; n && !included.has(n); n = n.parent) included.add(n);
  }
  if (!included.size) throw Error('No visible geometry for this selection');
  if (included.size > 0xffffff) throw Error('Too many parts for RGB IDs');

  const ids = new Map(), finishes = new Map(), meshes = new Map();
  const parts = [], materials = [], draws = [];
  const min = Array(3).fill(Infinity), max = Array(3).fill(-Infinity);
  for (const n of scene.nodes.values()) {
    if (!included.has(n)) continue;
    const id = parts.length + 1, world = matrix(n);
    ids.set(n, id);
    let material = null;
    if (n.mesh) {
      const mat = fields(n.mat, 'color rgb roughness metal emit grain pattern');
      const key = JSON.stringify(mat);
      if (!finishes.has(key)) {
        finishes.set(key, materials.length + 1);
        materials.push({ id: materials.length + 1, ...mat });
      }
      material = finishes.get(key);
      if (!meshes.has(n.mesh)) {
        const { data, indices, open } = n.mesh;
        meshes.set(n.mesh, { data: [...data], indices: [...indices], open: !!open });
      }
      const mesh = meshes.get(n.mesh);
      draws.push({ id, material, world, mesh, mat, cast: n.cast, tag: n.tag });
      for (let i = 0; i < mesh.data.length; i += 6) {
        const point = tools.M.transform(world, mesh.data.slice(i, i + 3));
        for (let j = 0; j < 3; j++) {
          min[j] = Math.min(min[j], point[j]);
          max[j] = Math.max(max[j], point[j]);
        }
      }
    }
    parts.push({
      id, name: n.id, parent: n.parent ? ids.get(n.parent) : null,
      material, world, pivot: world.slice(12, 15),
    });
  }
  if (![...min, ...max].every(Number.isFinite)) throw Error('Invalid transformed bounds');
  // Read an authored camera from this exact evaluation without serializing callbacks.
  onPose?.(scene, included);
  const config = fields(scene.config,
    'title sky horizon sun light ambient intensity shadows exposure shadowRadius shadowCenter surface');
  return {
    metresPerUnit, ...(sourceUnit === undefined ? {} : { sourceUnit }),
    pose: { time, part }, bounds: { min, max }, parts, materials, losses, lossClasses, draws, config,
  };
}
