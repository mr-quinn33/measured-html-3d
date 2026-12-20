import { isDeepStrictEqual } from 'node:util';
import { launch } from '../doctor.mjs';
import { resource, tools } from '../source.mjs';
import { camera } from './views.mjs';
import { chunk } from './png.mjs';
import { studio, studioRenderer } from './turnaround/studio.mjs';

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
function pack({ draws, config, bounds }, origin, lighting) {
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
    config: { ...config, ...lighting, shadowCenter:config.shadowCenter && offset(config.shadowCenter) },
  });
}

function runtime(neutral) {
  const source = resource('assets/viewer/renderer.js');
  const renderer = neutral ? studioRenderer(source) : source;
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
      const flags = window.fixedFrame.gl.getContextAttributes();
      if (transparent && !(flags?.alpha && flags.premultipliedAlpha))
        throw Error('WebGL capture requires a premultiplied alpha canvas.');
    };
  })()`;
}

// A registered camera may have any rigid world orientation. Use its actual axes
// rather than deriving the orientation from its name. Same rows as M.camera.
function projectedCamera(view) {
  const { origin:eye, width, height, near, far, right, up, forward, projection } = view;
  const ortho = projection === 'orthographic';
  const sx = ortho ? width/(2*view.ppu) : view.sx;
  const sy = ortho ? height/(2*view.ppu) : view.sy;
  if ((!ortho && projection !== 'perspective') || ![sx,sy,near,far].every(Number.isFinite)
      || sx <= 0 || sy <= 0 || near <= 0 || far <= near) throw Error('Invalid capture projection');
  const { times, dot } = tools.M;
  const row = (axis, k, offset = 0) => [...times(axis, k), offset-dot(axis, eye)*k];
  const rows = [
    row(right, 1/sx), row(up, 1/sy),
    ortho ? row(forward, 2/(far-near), -(far+near)/(far-near))
      : row(forward, (far+near)/(far-near), -2*near*far/(far-near)),
    ortho ? [0,0,0,1] : row(forward, 1),
  ];
  const matrix = Array.from({length:16}, (_, i) => rows[i%4][Math.floor(i/4)]);
  if (!matrix.every(Number.isFinite)) throw Error('Invalid capture basis');
  return { matrix, eye, forward, ortho, sx, near, far };
}

const prepared = new WeakMap();

export async function capture(page, snapshot, view, {
  clay = false, transparent = false, studio: policy,
} = {}) {
  const neutral = policy !== undefined;
  if (neutral && !isDeepStrictEqual(policy, studio(policy?.background)))
    throw Error('Supply an unmodified studio lighting preset.');
  // Keep studio rendering premultiplied until the final uniform matte. The opacity
  // and background choice can then change without rebuilding the WebGL scene.
  const alpha = neutral || transparent;
  const { min, max } = snapshot.bounds;
  const origin = min.map((n,i) => n + (max[i]-n)/2);
  const previous = prepared.get(page);
  if (previous?.snapshot !== snapshot || previous.alpha !== alpha || previous.neutral !== neutral) {
    prepared.delete(page);
    await page.evaluate(runtime(neutral));
    await page.evaluate(data => window.prepareCapture(data), {
      payload:pack(snapshot,origin,policy), transparent:alpha,
    });
    prepared.set(page, { snapshot, alpha, neutral });
  }
  const relative = view.origin.map((n,i) => n-origin[i]);
  const { matrix, eye, forward, ortho, sx, near, far } =
    (view.projection ? projectedCamera : camera)({ ...view, origin:relative });
  const cam = { matrix: [...matrix], eye, forward, ortho, sx, near, far };
  const url = await page.evaluate(({ width, height, cam, seconds, clay, matte }) => {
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
    if (!matte) return canvas.toDataURL('image/png');
    const output = window.fixedFrame.matte ??= document.createElement('canvas');
    if (output.width !== width) output.width = width;
    if (output.height !== height) output.height = height;
    const ctx = output.getContext('2d', { alpha:false, colorSpace:'srgb' });
    if (!ctx) throw Error('Cannot create studio background. Reduce capture dimensions.');
    ctx.fillStyle = matte;
    ctx.fillRect(0,0,width,height);
    ctx.drawImage(canvas,0,0);
    if (ctx.isContextLost?.()) throw Error('Studio background lost. Reduce capture dimensions.');
    return output.toDataURL('image/png');
  }, {
    width:view.width, height:view.height, cam, seconds:snapshot.pose.time, clay,
    matte:neutral && !transparent ? policy.color : null,
  });
  if (!url.startsWith('data:image/png;base64,')) throw Error('Canvas PNG encoding failed');
  const png = Buffer.from(url.split(',')[1], 'base64');
  if (!neutral) return png;
  // Chromium's default sRGB canvas encoder may omit its implicit profile.
  for (let i=8; i<png.length; i+=png.readUInt32BE(i)+12) {
    const type = png.toString('ascii',i+4,i+8);
    if (type === 'sRGB' || type === 'iCCP') return png;
    if (type === 'IDAT') break;
  }
  return Buffer.concat([png.subarray(0,33),chunk('sRGB',Buffer.of(0)),png.subarray(33)]);
}
