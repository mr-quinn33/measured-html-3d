import { check, digest, load, tools } from '../source.mjs';
import { snapshotAsset, validateAsset } from './asset.mjs';
import { decompose } from './clips.mjs';
import { materialOf as factors, portableMaterial } from './material.mjs';
import { projectUV } from './uv.mjs';

const name = x => typeof x === 'string' && !!x.trim();
const record = x => Object.prototype.toString.call(x) === '[object Object]';

function fields(input, keys, label) {
  if (!record(input) || ![null, Object.prototype].includes(Object.getPrototypeOf(input)) ||
      Reflect.ownKeys(input).some(k => !keys.includes(k)))
    throw Error('Invalid or unknown ' + label + ' field');
}

// Only authored, initially hidden roots can be switched on. Nested visibility
// is still resolved by the scene, including any other hidden ancestors.
function select(scene, layers) {
  const { layers: sets = {} } = scene.config;
  if (!record(sets) || !Array.isArray(layers) || new Set(layers).size !== layers.length)
    throw Error('Expected distinct authored layer names');
  const declared = new Map(Object.entries(sets)), claimed = new Set();
  for (const [key, ids] of declared) {
    if (!name(key) || !Array.isArray(ids) || !ids.length) throw Error('Invalid authored layer');
    for (const id of ids) {
      if (!name(id) || claimed.has(id) || scene.nodes.get(id)?.visible !== false)
        throw Error('Expected a distinct hidden root for layer ' + key);
      claimed.add(id);
    }
  }
  for (const key of layers) {
    if (!declared.has(key)) throw Error('Unknown layer selection');
    for (const id of declared.get(key)) scene.pose(id, { visible: true });
  }
  scene.update();
  return [...layers].sort().map(key => {
    for (const id of declared.get(key)) {
      if (!scene.draws.some(n => n.shown && scene.inside(n, id)))
        throw Error('No visible geometry under layer root ' + id);
    }
    return { name: key, roots: [...declared.get(key)] };
  });
}

function camera(name, cam) {
  // Preserve the actual lens after framing and compact viewport adaptation.
  const { eye, right, up, forward, sx, sy, near, far, width, height } = cam;
  const local = [...tools.M.axes(right, up, forward.map(x => -x), eye)];
  const clip = { znear: near, zfar: far };
  return cam.ortho
    ? { name, local, type: 'orthographic', orthographic: { xmag: sx, ymag: sy, ...clip } }
    : { name, local, type: 'perspective',
      perspective: { yfov: 2 * Math.atan(sy), aspectRatio: width / height, ...clip } };
}

function finish(draw, surface, convert, losses) {
  const m = factors(draw, { surface });
  const { opacity = 1, alphaMode = opacity < 1 ? 'BLEND' : 'OPAQUE', alphaCutoff = .5 } = draw.mat;
  if (alphaMode === 'OPAQUE' && opacity !== 1) throw Error('Opaque material discards opacity');
  m.baseColor[3] = opacity;
  for (const loss of m.losses) losses.add(loss);
  const base = portableMaterial({ ...m, alphaMode, alphaCutoff });
  if (!convert) return base;
  const { id, tag, cast } = draw;
  const converted = convert({ id, tag, cast }, base);
  if (!record(converted)) throw Error('materialOf must return a synchronous material descriptor');
  const result = portableMaterial(converted);
  for (const loss of result.losses) losses.add(loss);
  return result;
}

// Materialize the writer's default UV projection before sharing a mesh with
// another renderer. A second set always requires explicit authored corners.
function textureCoordinates(asset, node) {
  if (node.mesh === null) return;
  const mesh = asset.meshes[node.mesh];
  for (const p of mesh.primitives) {
    const bindings = Object.values(asset.materials[node.materials[p.slot]].textures);
    if (bindings.some(b => b.texCoord === 1) && !p.corners.uv1) throw Error('Missing required UV1');
    if (!p.corners.uv0 && (bindings.length || p.corners.uv1)) {
      const projected = projectUV({ ...mesh, primitives: [p] });
      p.corners.uv0 = projected.primitives[0].corners.uv0;
    }
  }
}

// Evaluate one trusted design, including its initial frame and at most one
// absolute-time seek. Neither a renderer nor a writer needs to run it again.
export function evaluateScene(source, options = {}) {
  fields(options, ['time', 'layers', 'width', 'height', 'materialOf'], 'evaluation');
  const { time = 0, layers = [], width = 960, height = 640, materialOf } = options;
  if (typeof source !== 'string') throw Error('Expected trusted design source text');
  if (!Number.isFinite(time) || time < 0) throw Error('Expected nonnegative time in seconds');
  if (![width, height].every(n => Number.isSafeInteger(n) && n > 0)) throw Error('Invalid viewport');
  if (materialOf !== undefined && typeof materialOf !== 'function') throw Error('Invalid materialOf');
  const scene = load(source);
  if (time) {
    if (scene.config.seekable !== true || !(scene.hooks.frame || scene.config.live))
      throw Error('Nonzero time requires a seekable onFrame or live shader');
    scene.animate(time, 0);
  }
  const selected = select(scene, layers);
  const revision = scene.revision;
  const checks = check(scene);
  if (!checks.passed.every(name)) throw Error('Expected text labels for authored checks');
  if (scene.revision !== revision) throw Error('Authored checks changed the evaluated pose');
  const cameras = scene.views.map(({ id }) => camera(id, scene.camera(id, width, height)));
  const losses = new Set(['Geometry uses float32 vertex samples.',
    'Lighting, shadows and display transforms require the receiving renderer.']);
  if (scene.hooks.frame) losses.add('Motion frozen at the selected time.');
  if (scene.config.surface) losses.add('Custom surface shader omitted.');
  if (scene.config.live) losses.add('Live shader animation omitted.');
  if (scene.actions.length || scene.hooks.pick || scene.hooks.key) losses.add('Interactions omitted.');
  if (scene.labels.length) losses.add('Viewer labels omitted.');
  const asset = snapshotAsset(scene, {
    cameras, materialOf: draw => finish(draw, scene.config.surface, materialOf, losses),
  });
  asset.selectionSets = selected.map(({ name, roots }) => ({
    name, nodes: roots.map(id => asset.idMap[id]),
  }));
  // Reserve pruned IDs without disclosing the hidden subtree in the GLB.
  const reserved = [...scene.nodes.keys()].filter(id => !Object.hasOwn(asset.idMap, id));
  if (reserved.length) asset.extras.reservedIdHashes = reserved.map(digest).sort();
  for (const node of asset.nodes) textureCoordinates(asset, node);
  return {
    asset: validateAsset(asset), checks: structuredClone(checks), sourceSha256: digest(source),
    time, layers: selected.map(s => s.name), viewport: { width, height }, losses: [...losses],
  };
}

// Batch attachments share one copy and one final asset validation. Only
// earlier nodes and materials are available by reference for each detail.
export function attachDetails(asset, details) {
  validateAsset(asset);
  if (!Array.isArray(details)) throw Error('Expected an array of local details');
  if (!details.length) return asset;
  const { reservedIdHashes = [] } = asset.extras;
  if (!Array.isArray(reservedIdHashes) || !reservedIdHashes.every(x => /^[0-9a-f]{64}$/.test(x)))
    throw Error('Invalid reserved ID hashes');
  const reserved = new Set(reservedIdHashes), ids = new Map(Object.entries(asset.idMap));
  const out = structuredClone(asset);
  out.materials = out.materials.map(portableMaterial);
  for (const detail of details) {
    fields(detail, ['id', 'parent', 'local', 'mesh', 'materials'], 'detail');
    const { id, parent, local, mesh, materials } = detail;
    if (!name(id) || ids.has(id) || reserved.has(digest(id))) throw Error('Invalid or duplicate detail ID');
    if (!ids.has(parent)) throw Error('Unknown detail parent');
    if (!Array.isArray(materials)) throw Error('Expected detail material bindings');
    const count = out.materials.length;
    const bindings = Array.from(materials, m => {
      if (record(m)) return out.materials.push(portableMaterial(m)) - 1;
      if (!Number.isInteger(m) || m < 0 || m >= count) throw Error('Invalid detail material index');
      return m;
    });
    const node = { id, name: id, parent: ids.get(parent), local: structuredClone(local),
      mesh: out.meshes.push(structuredClone(mesh)) - 1, materials: bindings, extras: { tag: 0, cast: true } };
    ids.set(id, out.nodes.push(node) - 1);
  }
  out.idMap = Object.fromEntries(ids);
  validateAsset(out);
  for (const node of out.nodes.slice(asset.nodes.length)) {
    decompose(node.local);
    textureCoordinates(out, node);
  }
  return out;
}

// The detail's origin is its pivot. Keep its transform local to its parent.
export function attachDetail(asset, detail) {
  return attachDetails(asset, [detail]);
}
