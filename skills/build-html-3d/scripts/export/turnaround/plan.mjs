import { directions } from './profile.mjs';
import { tools } from '../../source.mjs';
import { snapshot } from '../pose.mjs';
import { views } from '../views.mjs';

const { M } = tools;
const cardinal = { front: 0, right: 90, back: 180, left: -90 };
const decimal = /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i;

function requireValue(condition, message) {
  if (!condition) throw Object.assign(Error(message), { code: 'TURNAROUND_FRAME' });
}

// Paths and secrets do not belong in a portable part table or a list of suggestions.
export function stableId(id) {
  return typeof id === 'string' && id.trim().length > 0 &&
    !/[\p{Cc}<>\\@]|(?:^|\s)(?:\.{0,2}\/|[a-z]:\/)|:\/\/|\.\.\/|%[0-9a-f]{2}/iu.test(id) &&
    !/\b(?:pass(?:word|phrase)|token|secret|api[-_]?key|access[-_]?key|client[-_]?secret)\s*[:=]|\bbearer\s+|\b(?:sk-|gh[pousr]_|github_pat_|AKIA|ASIA)[\w-]{10,}/i.test(id);
}

function finite(values) {
  requireValue(values.every(Number.isFinite), 'Camera or transform exceeds the supported numeric range.');
  return [...values].map(n => n === 0 ? 0 : n);
}

// Columns are the world-space directions of frame +X, +Y, +Z. A positive yaw
// rotates the camera position from -Y toward +X, just like the viewer.
export function axesFor(front, world) {
  if (front === 'local') {
    requireValue(world?.length === 16, 'Local front needs one root. Choose --part or a world yaw.');
    const [x, y, z] = [0, 4, 8].map(i => M.unit(world.slice(i, i + 3)));
    requireValue(Math.max(Math.abs(M.dot(x,y)), Math.abs(M.dot(y,z)), Math.abs(M.dot(x,z))) < 1e-9 &&
      M.dot(M.cross(x,y),z) > 0, 'Local axes have shear or reflection. Supply a rigid parent or --front DEGREES.');
    const right = M.unit(M.cross(y,z));
    return [right, M.cross(z,right), z].map(finite);
  }
  const angle = Object.hasOwn(cardinal, front) ? cardinal[front] : decimal.test(front) ? Number(front) : NaN;
  requireValue(typeof front === 'string' && Number.isFinite(angle),
    'Use --front front, left, back, right, local or a yaw in degrees.');
  const { right, forward, up } = M.orient(angle % 360, 0);
  return [right, forward, up].map(axis => [...axis].map(n => Math.abs(n) < 1e-15 ? 0 : n));
}

function* vertices(draws, anchor, rotation) {
  for (const { mesh, world } of draws) {
    // Remove the large world translation before projecting each vertex.
    const relative = [...world];
    for (let k = 0; k < 3; k++) relative[12+k] -= anchor[k];
    const matrix = M.multiply(rotation, relative);
    for (let i = 0; i < mesh.data.length; i += 6)
      yield M.transform(matrix, mesh.data.slice(i, i + 3));
  }
}

function makeFrame(scene, front, selected, size) {
  const basis = axesFor(front, selected?.world);
  const transpose = [0, 1, 2].map(i => basis.map(axis => axis[i]));
  const anchor = M.mid(scene.bounds.min, scene.bounds.max);
  const box = M.bounds(vertices(scene.draws, anchor, M.axes(...transpose)));
  const center = finite(M.plus(anchor, M.transform(M.axes(...basis), box.center)));
  const worldFromFrame = finite(M.axes(...basis, center));
  const frameFromWorld = finite(M.axes(...transpose, basis.map(axis => -M.dot(axis, center))));
  const extent = finite(M.times(box.size, .5));
  const bounds = { min: finite(M.times(extent, -1)), max: extent };
  return { front, worldFromFrame, frameFromWorld, bounds, center, margin: Math.max(24, Math.ceil(size * .06)) };
}

function worldCamera(camera, matrix) {
  const v = { ...camera, origin: finite(M.transform(matrix, camera.origin)) };
  for (const key of ['right', 'up', 'forward']) v[key] = finite(M.transform(matrix, camera[key], 0));
  return v;
}

export function registeredViews(frame, ids, size) {
  requireValue(Array.isArray(ids), 'Expected a list of registered camera IDs.');
  const ordered = directions.filter(id => ids.includes(id));
  requireValue(ordered.length && ordered.length === ids.length,
    'Choose unique camera IDs from ' + directions.join(',') + '.');
  const basis = views(frame.bounds, { width:size, height:size, ids:ordered, margin:frame.margin });
  return basis.map(v => worldCamera({ ...v, projection:'orthographic' }, frame.worldFromFrame));
}

function perspective(id, camera) {
  const { width, height, sx, sy, near, far, eye, right, up, forward } = camera;
  finite([sx,sy,near,far]);
  return { id, projection:'perspective', width, height, sx, sy, near, far,
    origin:finite(eye), right:finite(right), up:finite(up), forward:finite(forward) };
}

export function heroView(frame, size) {
  const box = M.bounds([frame.bounds.min, frame.bounds.max]);
  const spec = M.frame(box, { yaw:34, pitch:36, aspect:1, fov:35, padding:1.13 });
  return worldCamera(perspective('hero', M.camera(spec, size, size)), frame.worldFromFrame);
}

function playerCamera(authored, viewId, size) {
  const view = authored.views.find(v => v.id === viewId);
  requireValue(view, 'Unknown player view. Choose an existing perspective view ID with --player.');
  requireValue(view.spec.span === undefined, 'Orthographic player view. Choose a perspective view or omit --player.');
  const { aspect } = view.spec;
  const width = Math.round(size * Math.min(1, aspect));
  const height = Math.round(size / Math.max(1, aspect));
  requireValue(width && height, 'Player aspect is too extreme. Increase --size or choose another perspective view.');
  return authored.camera(viewId, width, height);
}

export function planFrame(source, options = {}) {
  const { part = null, whole = false, exclude = [], preview = false, front = 'front',
    time = '0', player, hero = false } = options;
  requireValue(part === null || (stableId(part) && !whole), 'Choose a stable --part ID or --whole, never both.');
  requireValue(Array.isArray(exclude) && exclude.every(stableId) && new Set(exclude).size === exclude.length,
    'Use distinct stable IDs for --exclude.');
  requireValue(player === undefined || stableId(player), 'Use a stable view ID for --player.');
  requireValue(!preview || options.size === undefined, 'Use --preview or --size, never both.');
  const match = /^(\d+)x(\d+)$/i.exec(options.size ?? (preview ? '512x512' : '2048x2048'));
  const size = Number(match?.[1]);
  requireValue(size === Number(match?.[2]) && size > 48 && size <= 4096,
    'Turnaround needs a square --size WIDTHxHEIGHT, 49 to 4096 pixels per edge.');
  requireValue(decimal.test(time) && Number.isFinite(Number(time)) && Number(time) >= 0,
    'Use a nonnegative absolute --time in seconds.');

  let playerCam, translucent = false;
  const scene = snapshot(source, { time:Number(time), part, exclude,
    onPose(authored, included) {
      if (player !== undefined) playerCam = playerCamera(authored, player, size);
      for (const {mat} of included) {
        if (mat && (mat.transparent || mat.opacity < 1 || mat.alpha < 1 || mat.transmission > 0))
          translucent = true;
      }
    },
  });
  requireValue(scene.parts.every(p => stableId(p.name)), 'Use portable part IDs without paths or sensitive values.');
  const roots = scene.parts.filter(p => p.parent === null);
  // A single group can be the root of an entire level. Do not assume its floor
  // and all its children belong to the same prop just because they share a transform.
  if (part === null && !whole && (roots.length > 1 || (scene.draws.length > 1 && !exclude.length))) {
    const candidates = roots.map(p => p.name);
    // Follow wrapper transforms down to the first branch. Avoid listing every
    // decorative leaf of the assembly alongside the objects in the level.
    const byParent = new Map();
    for (const child of scene.parts) {
      if (!byParent.has(child.parent)) byParent.set(child.parent, []);
      byParent.get(child.parent).push(child);
    }
    for (const root of roots) {
      let parent = root;
      while (parent) {
        const children = byParent.get(parent.id) ?? [];
        for (const child of children)
          if (roots.length === 1 || child.material === null) candidates.push(child.name);
        parent = children.length === 1 ? children[0] : null;
      }
    }
    throw Object.assign(Error('Ambiguous object scope. Select --part ID or confirm the full object with --whole.'), {
      code:'AMBIGUOUS_SELECTION', candidates,
    });
  }
  const finish = scene.config.surface ?? '';
  requireValue(typeof finish === 'string', 'Custom surfaces must be GLSL source strings.');
  const surface = finish.replace(/\/\*[\s\S]*?\*\/|\/\/[^\n]*/g, ' ');
  requireValue(!/\b(?:eye|forward|parallel|gl_FragCoord|gl_FrontFacing|gl_FragDepth|dFdx|dFdy|fwidth|discard)\b/.test(surface),
    'This custom surface changes with the camera or affects visibility. Use a camera-independent finish for registered capture.');

  const selected = part === null ? (roots.length === 1 ? roots[0] : null) : scene.parts.find(p => p.name === part);
  const frame = makeFrame(scene, front, selected, size);
  const ids = options.views === undefined ? directions : options.views.split(',');
  const cameras = registeredViews(frame, ids, size);
  const companions = [];
  const exactlyFour = ids.length === 4 && options.passes === 'beauty';
  if (hero || (options['critical-top'] !== undefined && !exactlyFour)) companions.push(heroView(frame, size));
  if (playerCam) {
    for (const point of vertices(scene.draws, [0,0,0], M.identity())) {
      const [x,y,z] = playerCam.project(point);
      requireValue(z >= playerCam.near && z <= playerCam.far && x >= 0 && x <= playerCam.width &&
        y >= 0 && y <= playerCam.height, 'Player view clips the selection. Choose another view or omit --player.');
    }
    companions.push({ ...perspective('player', playerCam), viewId:player });
  }
  return { scene, frame, views:cameras, companions, translucent, selection:{ whole, exclude:[...exclude] } };
}
