// glTF 2.0 binary snapshot of visible scene nodes at the authored initial pose.
import { tools } from './source.mjs';
const { M } = tools;
export function glb(scene) {
  const doc = {
    asset: { version: '2.0', generator: 'Measured HTML 3D' },
    scene: 0,
    scenes: [{ name: scene.config.title, nodes: [0] }],
    nodes: [],
    meshes: [],
    materials: [],
    buffers: [],
    bufferViews: [],
    accessors: [],
  };
  // Change from Z-up to Y-up once at the root. Keep part origins, dimensions and hierarchy.
  const metres = scene.config.metresPerUnit ?? 1;
  M.requireThat(Number.isFinite(metres) && metres > 0, 'metresPerUnit must be positive');
  const root = { name: 'World', rotation: [-Math.SQRT1_2, 0, 0, Math.SQRT1_2], children: [] };
  if (metres !== 1) root.scale = [metres, metres, metres];
  doc.nodes.push(root);
  let length = 0;
  const binary = [],
    geometry = new Map(),
    materials = new Map(),
    models = new Map(),
    hierarchy = new Map();
  function store(data, target, byteStride) {
    // Both input streams contain only 32-bit elements. Write little-endian explicitly.
    const bytes = Buffer.alloc(data.length * 4);
    const write = target === 34962 ? 'writeFloatLE' : 'writeUInt32LE';
    data.forEach((v, i) => bytes[write](v, i * 4));
    const index =
      doc.bufferViews.push({
        buffer: 0,
        byteOffset: length,
        byteLength: bytes.length,
        byteStride,
        target,
      }) - 1;
    binary.push(bytes);
    length += bytes.length;
    return index;
  }
  function geometryOf(mesh) {
    if (geometry.has(mesh)) return geometry.get(mesh);
    const { data, indices } = mesh;
    const bufferView = store(data, 34962, 24);
    const count = data.length / 6,
      min = [Infinity, Infinity, Infinity],
      max = [-Infinity, -Infinity, -Infinity];
    for (let i = 0; i < count; i++)
      for (let j = 0; j < 3; j++) {
        const x = data[6 * i + j];
        min[j] = Math.min(min[j], x);
        max[j] = Math.max(max[j], x);
      }
    const position =
      doc.accessors.push({ bufferView, componentType: 5126, count, type: 'VEC3', min, max }) - 1;
    const normal =
      doc.accessors.push({ bufferView, byteOffset: 12, componentType: 5126, count, type: 'VEC3' }) - 1;
    const faces =
      doc.accessors.push({
        bufferView: store(indices, 34963),
        componentType: 5125,
        count: indices.length,
        type: 'SCALAR',
      }) - 1;
    const primitive = { attributes: { POSITION: position, NORMAL: normal }, indices: faces };
    geometry.set(mesh, primitive);
    return primitive;
  }
  function materialOf(n) {
    const m = n.mat,
      rgb = m.rgb.map((c) => c ** 2.2);
    const data = {
      pbrMetallicRoughness: {
        baseColorFactor: [...rgb, 1],
        metallicFactor: m.metal,
        roughnessFactor: m.roughness,
      },
      doubleSided: n.mesh.open,
      emissiveFactor: rgb.map((c) => Math.min(1, c * m.emit)),
    };
    const key = JSON.stringify(data);
    if (!materials.has(key)) materials.set(key, doc.materials.push(data) - 1);
    return materials.get(key);
  }
  const identity = M.identity();
  function register(n) {
    if (!n) return root;
    if (hierarchy.has(n)) return hierarchy.get(n);
    const parent = register(n.parent);
    const out = { name: n.id };
    if (n.local.some((x, i) => Math.abs(x - identity[i]) > 1e-14)) out.matrix = n.local;
    const children = (parent.children ??= []);
    children.push(doc.nodes.push(out) - 1);
    hierarchy.set(n, out);
    return out;
  }
  scene.update();
  for (const n of scene.draws)
    if (n.shown) {
      const primitive = { ...geometryOf(n.mesh), material: materialOf(n) };
      const key = primitive.indices + '/' + primitive.material;
      if (!models.has(key)) models.set(key, doc.meshes.push({ primitives: [primitive] }) - 1);
      register(n).mesh = models.get(key);
    }
  M.requireThat(doc.meshes.length, 'No visible meshes to export');
  doc.buffers.push({ byteLength: length });
  const json = Buffer.from(JSON.stringify(doc), 'utf8');
  const paddedLength = 4 * Math.ceil(json.length / 4);
  const data = Buffer.alloc(28 + paddedLength + length, 0x20);
  data.write('glTF');
  data.writeUInt32LE(2, 4);
  data.writeUInt32LE(data.length, 8);
  data.writeUInt32LE(paddedLength, 12);
  data.write('JSON', 16);
  json.copy(data, 20);
  data.writeUInt32LE(length, 20 + paddedLength);
  data.writeUInt32LE(0x004e4942, 24 + paddedLength);
  Buffer.concat(binary).copy(data, 28 + paddedLength);
  return data;
}
