import { launch } from '../doctor.mjs';
import { resource } from '../source.mjs';
import { camera } from './views.mjs';

export async function withBrowser({ browser }, run) {
  const instance = await launch(browser);
  try {
    const page = await instance.newPage({ offline: true, serviceWorkers: 'block' });
    await page.route('**/*', route => route.abort());
    return await run(page);
  } finally {
    await instance.close();
  }
}

// Keep shared meshes shared across the wire. Playwright's recursive object
// serializer is expensive on large numeric arrays, so send one JSON string.
function pack({ draws, config, bounds }, origin) {
  // Subtract the same world-space center in double precision before the
  // instance buffer, camera and shadow pass are narrowed to GPU floats.
  const offset = p => p.map((n,i) => n-origin[i]);
  const ids = new Map();
  const instances = draws.map(({ mesh, ...draw }) => {
    if (!ids.has(mesh)) ids.set(mesh, ids.size);
    const world = [...draw.world];
    for (let i=0; i<3; i++) world[12+i] -= origin[i];
    return { ...draw, world, mesh: ids.get(mesh) };
  });
  return JSON.stringify({
    instances, meshes: [...ids.keys()], origin,
    bounds: { min:offset(bounds.min), max:offset(bounds.max) },
    config: { ...config, shadowCenter:config.shadowCenter && offset(config.shadowCenter) },
  });
}

function runtime() {
  const renderer = resource('assets/viewer/renderer.js');
  // Only installed viewer code enters this script. Scene values are passed as data.
  return `(() => {
    ${resource('assets/viewer/math.js')}
    ${renderer}
    window.prepareCapture = ({payload,transparent}) => {
      window.fixedFrame?.gl.getExtension('WEBGL_lose_context')?.loseContext();
      const { instances, meshes, config, bounds, origin } = JSON.parse(payload);
      for (const mesh of meshes) {
        mesh.data = new Float32Array(mesh.data);
        mesh.indices = new Uint32Array(mesh.indices);
      }
      const canvas = document.createElement('canvas');
      const scene = {
        config, revision: 0, update() {},
        initial: M.bounds([bounds.min, bounds.max]),
        draws: instances.map(n => ({ ...n, shown: true, mesh: meshes[n.mesh] })),
        color: hex => hex.slice(1).match(/../g).map(x => parseInt(x, 16) / 255),
      };
      window.fixedFrame = { canvas, ...createRenderer(canvas, scene, {transparent,origin}) };
    };
  })()`;
}

const prepared = new WeakMap();

export async function capture(page, snapshot, view, { clay = false, transparent = false } = {}) {
  const { min, max } = snapshot.bounds;
  const origin = min.map((n,i) => n + (max[i]-n)/2);
  const previous = prepared.get(page);
  if (previous?.snapshot !== snapshot || previous.transparent !== transparent) {
    prepared.delete(page);
    await page.evaluate(runtime());
    await page.evaluate(data => window.prepareCapture(data), {payload:pack(snapshot,origin),transparent});
    prepared.set(page, { snapshot, transparent });
  }
  const relative = view.origin.map((n,i) => n-origin[i]);
  const { matrix, eye, forward, ortho, sx, near, far } = camera({ ...view, origin:relative });
  const cam = { matrix: [...matrix], eye, forward, ortho, sx, near, far };
  const url = await page.evaluate(({ width, height, cam, seconds, clay }) => {
    const { canvas, gl, render } = window.fixedFrame;
    const limit = Math.min(gl.getParameter(gl.MAX_RENDERBUFFER_SIZE), gl.getParameter(gl.MAX_TEXTURE_SIZE));
    if (Math.max(width, height) > limit) throw Error('Reduce capture dimensions for this GPU');
    if (canvas.width !== width) canvas.width = width;
    if (canvas.height !== height) canvas.height = height;
    render(cam, seconds, clay);
    if (gl.isContextLost() || gl.getError() !== gl.NO_ERROR ||
        gl.drawingBufferWidth !== width || gl.drawingBufferHeight !== height) {
      throw Error('WebGL capture failed. Reduce size or check GPU support.');
    }
    return canvas.toDataURL('image/png');
  }, { width: view.width, height: view.height, cam, seconds: snapshot.pose.time, clay });
  if (!url.startsWith('data:image/png;base64,')) throw Error('Canvas PNG encoding failed');
  return Buffer.from(url.split(',')[1], 'base64');
}
