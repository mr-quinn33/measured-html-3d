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
function pack({ draws, config, bounds }) {
  const ids = new Map();
  const instances = draws.map(({ mesh, ...draw }) => {
    if (!ids.has(mesh)) ids.set(mesh, ids.size);
    return { ...draw, mesh: ids.get(mesh) };
  });
  return JSON.stringify({ instances, meshes: [...ids.keys()], config, bounds });
}

function runtime(transparent) {
  let renderer = resource('assets/viewer/renderer.js');
  if (transparent) {
    // The resolved MSAA colors already contain premultiplied coverage.
    // Preserve it through the composite and let the canvas encode straight PNG.
    const background = '+paper*(1.-c.a),1.';
    if (!renderer.includes(background) || !renderer.includes('alpha: false')) {
      throw Error('Incompatible viewer composite for transparent capture');
    }
    renderer = renderer.replace('alpha: false', 'alpha: true').replace(background, ',c.a');
  }
  // Only installed viewer code enters this script. Scene values are passed as data.
  return `(() => {
    ${resource('assets/viewer/math.js')}
    ${renderer}
    window.prepareCapture = payload => {
      window.fixedFrame?.gl.getExtension('WEBGL_lose_context')?.loseContext();
      const { instances, meshes, config, bounds } = JSON.parse(payload);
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
      window.fixedFrame = { canvas, ...createRenderer(canvas, scene) };
    };
  })()`;
}

const prepared = new WeakMap();

export async function capture(page, snapshot, view, { clay = false, transparent = false } = {}) {
  const previous = prepared.get(page);
  if (previous?.snapshot !== snapshot || previous.transparent !== transparent) {
    prepared.delete(page);
    await page.evaluate(runtime(transparent));
    await page.evaluate(data => window.prepareCapture(data), pack(snapshot));
    prepared.set(page, { snapshot, transparent });
  }
  const { matrix, eye, forward, ortho, sx, near, far } = camera(view);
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
