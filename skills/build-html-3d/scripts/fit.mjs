// Local reprojection fit. The user supplies the scale, correspondences and free parameters.
import { tools } from './source.mjs';
const { M } = tools,
  { requireThat: ok } = M;
const axes = ['targetX', 'targetY', 'targetZ'];

// Small, pivoted linear solve. Each Jacobian column has already been normalized.
function solve(matrix, rhs) {
  const n = rhs.length,
    rows = matrix.map((row, i) => [...row, rhs[i]]);
  for (let k = 0; k < n; k++) {
    let best = k;
    for (let i = k + 1; i < n; i++) if (Math.abs(rows[i][k]) > Math.abs(rows[best][k])) best = i;
    [rows[best], rows[k]] = [rows[k], rows[best]];
    const pivot = rows[k][k];
    ok(
      Math.abs(pivot) > 1e-10,
      'Ambiguous fit. Fix a parameter or spread the measured anchors across the scene.'
    );
    for (let j = k; j <= n; j++) rows[k][j] /= pivot;
    for (let i = 0; i < n; i++)
      if (i !== k) {
        const factor = rows[i][k];
        for (let j = k; j <= n; j++) rows[i][j] -= factor * rows[k][j];
      }
  }
  return rows.map((row) => row[n]);
}

export function fit(data) {
  const { size, points, camera: input, solve: free = ['yaw', 'pitch', 'distance'], tolerance } = data;
  const [width, height] = M.vec(size, 'size', 2);
  ok(width > 0 && height > 0, 'Invalid reference size');
  const aspect = width / height;
  const initial = { roll: 0, fov: 45, ...input, aspect };
  M.camera(initial, width, height);
  const orthographic = initial.span !== undefined;
  const allowed = ['yaw', 'pitch', 'roll', ...axes, ...(orthographic ? ['span'] : ['distance', 'fov'])];
  ok(
    Array.isArray(free) &&
      free.length &&
      new Set(free).size === free.length &&
      free.every((k) => allowed.includes(k)),
    'Choose unique variables from ' + allowed.join(', ')
  );
  ok(Array.isArray(points), 'Provide world and pixel points');
  if (tolerance !== undefined)
    ok(Number.isFinite(tolerance) && tolerance >= 0, 'Invalid pixel tolerance');
  for (const p of points) {
    M.vec(p.world, 'world');
    M.vec(p.pixel, 'pixel', 2);
    ok(p.weight === undefined || (Number.isFinite(p.weight) && p.weight > 0), 'Invalid anchor weight');
  }
  const used = points.filter((p) => !p.holdout);
  ok(used.length * 2 > free.length, 'Supply more measured points than unknown coordinates');
  function values(spec) {
    return free.map((k) => (axes.includes(k) ? spec.target[axes.indexOf(k)] : spec[k]));
  }
  function unpack(x) {
    const spec = { ...initial, target: [...initial.target] };
    free.forEach((k, i) => {
      if (axes.includes(k)) spec.target[axes.indexOf(k)] = x[i];
      else spec[k] = x[i];
    });
    return spec;
  }
  function residuals(x) {
    const spec = unpack(x);
    if (
      Math.abs(spec.pitch) > 90.1 ||
      spec.distance <= 0 ||
      spec.fov <= 0.1 ||
      spec.fov >= 178 ||
      spec.span <= 0
    )
      return null;
    const cam = M.camera(spec, width, height);
    const errors = [];
    for (const p of used) {
      const [u, v, z] = cam.project(p.world);
      if (z <= cam.near || z >= cam.far) return null;
      const weight = Math.sqrt(p.weight ?? 1);
      errors.push((u - p.pixel[0]) * weight, (v - p.pixel[1]) * weight);
    }
    return errors;
  }
  const dot = (a, b) => a.reduce((sum, v, i) => sum + v * b[i], 0);
  let x = values(initial),
    residual = residuals(x),
    damping = 0.001,
    steps = 0;
  ok(residual, 'Place the measured points in front of the initial camera and inside its depth range');
  const start = Math.sqrt(dot(residual, residual) / used.length);
  function system() {
    const deriv = x.map((v, i) => {
      const eps = Math.max(Math.abs(v), 1) * 1e-6;
      const lo = [...x],
        hi = [...x];
      lo[i] -= eps;
      hi[i] += eps;
      const a = residuals(lo),
        b = residuals(hi);
      ok(a && b, 'Move the initial lens away from its limits');
      return a.map((t, j) => (b[j] - t) / (2 * eps));
    });
    const norms = deriv.map((d) => Math.sqrt(dot(d, d)));
    ok(
      norms.every((n) => n > 1e-10),
      'A free variable has no effect on the landmarks. Lock it.'
    );
    const J = deriv.map((col, i) => col.map((v) => v / norms[i]));
    return { A: J.map((a) => J.map((b) => dot(a, b))), b: J.map((c) => -dot(c, residual)), norms };
  }
  for (; steps < 100; steps++) {
    const { A, b, norms } = system();
    const delta = solve(
      A.map((r, i) => r.map((v, j) => (i === j ? v + damping : v))),
      b
    );
    const proposal = x.map((v, i) => v + delta[i] / norms[i]);
    const next = residuals(proposal);
    if (next && dot(next, next) < dot(residual, residual)) {
      const gain = dot(residual, residual) - dot(next, next);
      x = proposal;
      residual = next;
      damping = Math.max(1e-11, damping * 0.25);
      if (gain < 1e-16) break;
    } else {
      damping *= 8;
      if (damping > 1e12) break;
    }
  }
  const { A, b } = system();
  solve(A, b); // Test the undamped system even if the initial guess happened to fit.
  const spec = unpack(x),
    cam = M.camera(spec, width, height);
  const errors = points.map((p, i) => {
    const [x, y, z] = cam.project(p.world);
    ok(z > cam.near && z < cam.far, 'Final anchor outside depth range: ' + (p.name || i));
    return {
      name: p.name ?? String(i),
      holdout: !!p.holdout,
      projected: [x, y],
      errorPx: Math.hypot(x - p.pixel[0], y - p.pixel[1]),
    };
  });
  const rms = (list) =>
    list.length ? Math.sqrt(list.reduce((t, e) => t + e.errorPx ** 2, 0) / list.length) : null;
  const maxPx = Math.max(...errors.map((e) => e.errorPx));
  return {
    camera: spec,
    initialWeightedRmsPx: start,
    fitRmsPx: rms(errors.filter((e) => !e.holdout)),
    holdoutRmsPx: rms(errors.filter((e) => e.holdout)),
    maxPx,
    withinTolerance: tolerance === undefined ? null : maxPx <= tolerance,
    errors,
  };
}
