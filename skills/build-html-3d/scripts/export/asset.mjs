function expect(test, field) {
  if (!test) throw Error('Invalid asset v1 ' + field);
}

const object = x => x !== null && typeof x === 'object' && !Array.isArray(x);
const name = x => typeof x === 'string' && !!x.trim();
const ref = (i, count) => Number.isInteger(i) && i >= 0 && i < count;

function fields(value, keys, optional = '') {
  const required = keys.split(' ').filter(Boolean), allowed = [...required, ...optional.split(' ').filter(Boolean)];
  expect(object(value) && required.every(k => Object.hasOwn(value, k)) &&
    Object.keys(value).every(k => allowed.includes(k)), 'fields (' + keys + ')');
}

function json(value) {
  if (value === null || typeof value === 'boolean' || typeof value === 'string') return;
  if (Array.isArray(value)) {
    for (const item of value) json(item);
  } else if (object(value) && Object.prototype.toString.call(value) === '[object Object]') {
    for (const item of Object.values(value)) json(item);
  } else expect(Number.isFinite(value), 'JSON value');
}

function numbers(a, length, field) {
  expect(Array.isArray(a) && length > 0 && a.length === length, field);
  for (const v of a) expect(Number.isFinite(v), field);
}

function matrix(m) {
  numbers(m, 16, 'local');
  const det = m[0] * (m[5] * m[10] - m[6] * m[9])
    - m[4] * (m[1] * m[10] - m[2] * m[9])
    + m[8] * (m[1] * m[6] - m[2] * m[5]);
  expect(!m[3] && !m[7] && !m[11] && m[15] === 1 && Number.isFinite(det) && det > 0, 'affine transform');
}

function boundsOf(p) {
  const min = p.slice(0, 3), max = min.slice();
  for (let i = 3; i < p.length; i++) {
    const j = i % 3;
    min[j] = Math.min(min[j], p[i]);
    max[j] = Math.max(max[j], p[i]);
  }
  return { min, max };
}

function checkMesh(m) {
  fields(m, 'name positions normals primitives bounds open');
  expect(name(m.name) && typeof m.open === 'boolean', 'mesh');
  const p = m.positions;
  numbers(p, p?.length, 'positions');
  expect(p.length % 3 === 0, 'vertex count');
  numbers(m.normals, p.length, 'normals');
  fields(m.bounds, 'min max');
  for (const [key, v] of Object.entries(boundsOf(p))) {
    numbers(m.bounds[key], 3, 'bounds');
    expect(v.every((x, i) => x === m.bounds[key][i]), 'stale bounds');
  }
  expect(Array.isArray(m.primitives) && m.primitives.length, 'primitives');
  const slots = new Set();
  for (const primitive of m.primitives) {
    fields(primitive, 'indices slot corners');
    const { indices, slot, corners } = primitive;
    expect(ref(slot, m.primitives.length), 'slot');
    slots.add(slot);
    expect(Array.isArray(indices) && indices.length && indices.length % 3 === 0, 'triangles');
    for (const i of indices) expect(ref(i, p.length / 3), 'index');
    fields(corners, '', 'uv0 uv1 normals');
    for (const [key, values] of Object.entries(corners))
      numbers(values, indices.length * (key === 'normals' ? 3 : 2), 'corner ' + key);
  }
  for (const slot of slots) expect(slot < slots.size, 'noncontiguous slots');
  return slots.size;
}

function checkCamera(c) {
  expect(c.type === 'perspective' || c.type === 'orthographic', 'camera type');
  fields(c, 'name local type ' + c.type);
  expect(name(c.name), 'camera name');
  matrix(c.local);
  const spec = c[c.type];
  fields(spec, c.type === 'perspective' ? 'yfov aspectRatio znear zfar' : 'xmag ymag znear zfar');
  expect(Object.values(spec).every(x => Number.isFinite(x) && x > 0) &&
    spec.zfar > spec.znear && (c.type !== 'perspective' || spec.yfov < Math.PI), 'projection');
}

export function validateAsset(asset) {
  expect(asset?.version === 1, 'version');
  fields(asset, 'version name metresPerUnit nodes meshes materials idMap extras', 'cameras selectionSets');
  const { nodes, meshes, materials, idMap, metresPerUnit, cameras = [], selectionSets = [] } = asset;
  expect(name(asset.name) && Number.isFinite(metresPerUnit) && metresPerUnit > 0, 'name or scale');
  expect([nodes, meshes, materials, cameras, selectionSets].every(Array.isArray) &&
    nodes.length && meshes.length && materials.length, 'collections');
  expect(object(idMap) && Object.keys(idMap).length === nodes.length, 'idMap');
  const slots = meshes.map(checkMesh);
  let draws = 0;
  for (const [i, n] of nodes.entries()) {
    fields(n, 'id name parent local mesh materials extras');
    expect(name(n.id) && name(n.name) && Object.hasOwn(idMap, n.id) && idMap[n.id] === i, 'node ID');
    expect(n.parent === null || ref(n.parent, i), 'parent order');
    matrix(n.local);
    if (n.mesh !== null) {
      expect(ref(n.mesh, meshes.length), 'mesh reference');
      draws++;
    }
    expect(Array.isArray(n.materials) && n.materials.length === (n.mesh === null ? 0 : slots[n.mesh]), 'bindings');
    for (const index of n.materials) expect(ref(index, materials.length), 'material reference');
    expect(object(n.extras), 'node extras');
    json(n.extras);
  }
  expect(draws && object(asset.extras), 'draws or extras');
  json(asset.extras);
  for (const m of materials) {
    expect(object(m), 'material');
    json(m);
  }
  for (const c of cameras) checkCamera(c);
  for (const set of selectionSets) {
    fields(set, 'name nodes');
    expect(name(set.name) && Array.isArray(set.nodes) && set.nodes.length, 'selection set');
    for (const i of set.nodes) expect(ref(i, nodes.length), 'selection node');
  }
  return asset;
}

function meshOf(mesh, name) {
  const positions = [], normals = [], { data, indices, open } = mesh;
  for (let i = 0; i < data.length; i += 6) {
    positions.push(data[i], data[i + 1], data[i + 2]);
    normals.push(data[i + 3], data[i + 4], data[i + 5]);
  }
  return { name, positions, normals, open: !!open, bounds: boundsOf(positions),
    primitives: [{ indices: [...indices], slot: 0, corners: {} }] };
}

export function snapshotAsset(scene, {
  materialOf = n => n.mat, cameras = [], selectionSets = [], extras = {}
} = {}) {
  scene.update();
  const { title: name, metresPerUnit = 1, sourceUnit } = scene.config;
  const units = new Map([['m', 1], ['cm', 0.01], ['mm', 0.001]]);
  expect(sourceUnit === undefined || units.get(sourceUnit) === metresPerUnit, 'source unit');
  const nodes = [], meshes = [], materials = [], ids = new Map();
  const visible = new Set(), geometry = new Map(), finishes = new Map();
  for (const draw of scene.draws) if (draw.shown)
    for (let p = draw; p && !visible.has(p); p = p.parent) visible.add(p);
  for (const n of scene.nodes.values()) {
    if (!visible.has(n)) continue;
    const node = { id: n.id, name: n.id, parent: n.parent ? ids.get(n.parent.id) : null,
      local: [...n.local], mesh: null, materials: [], extras: { tag: n.tag, cast: n.cast } };
    if (n.mesh && n.shown) {
      if (!geometry.has(n.mesh))
        geometry.set(n.mesh, meshes.push(meshOf(n.mesh, n.id)) - 1);
      node.mesh = geometry.get(n.mesh);
      const material = materialOf(n);
      json(material);
      const key = JSON.stringify(material);
      if (!finishes.has(key)) finishes.set(key, materials.push(JSON.parse(key)) - 1);
      node.materials.push(finishes.get(key));
    }
    ids.set(n.id, nodes.push(node) - 1);
  }
  return validateAsset({ version: 1, name, metresPerUnit, nodes, materials, meshes,
    idMap: Object.fromEntries(ids), ...structuredClone({ cameras, selectionSets, extras }) });
}
