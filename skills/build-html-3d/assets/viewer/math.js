// One right-handed coordinate frame for building, drawing, measuring and picking.
// Columns are contiguous. Points are column vectors. Public rotations use degrees.
const M = (() => {
  const DEG = Math.PI / 180;
  const plus = (a, b) => a.map((x, i) => x + b[i]);
  const minus = (a, b) => a.map((x, i) => x - b[i]);
  const times = (v, k) => v.map((x) => x * k);
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const cross = (a, b) => [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0],
  ];
  const length = (v) => Math.hypot(...v);
  const mid = (a, b) => times(plus(a, b), 0.5);
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  const origin = [0, 0, 0];
  function requireThat(test, message) {
    if (!test) throw new Error(message);
  }
  function vec(a, name = 'point', n = 3) {
    requireThat(
      Array.isArray(a) && a.length === n && a.every(Number.isFinite),
      name + ' needs ' + n + ' finite numbers'
    );
    return a;
  }
  function unit(v) {
    const n = length(v);
    requireThat(Number.isFinite(n) && n > 1e-14, 'A direction has zero length');
    return times(v, 1 / n);
  }
  function basis(zAxis, hint) {
    const z = unit(zAxis);
    const axis = hint || (Math.abs(z[2]) < 0.94 ? [0, 0, 1] : [0, 1, 0]);
    const x = unit(cross(axis, z));
    return [x, cross(z, x), z];
  }
  function axes(x, y, z, p = origin) {
    return [...x, 0, ...y, 0, ...z, 0, ...p, 1];
  }
  const identity = () => axes([1, 0, 0], [0, 1, 0], [0, 0, 1]);
  function multiply(a, b) {
    const out = new Array(16);
    for (let i = 0; i < 16; ++i) {
      const row = i % 4,
        col = i - row;
      out[i] =
        a[row] * b[col] + a[row + 4] * b[col + 1] + a[row + 8] * b[col + 2] + a[row + 12] * b[col + 3];
    }
    return out;
  }
  function transform(a, v, w = 1) {
    return [0, 1, 2].map((i) => a[i] * v[0] + a[i + 4] * v[1] + a[i + 8] * v[2] + w * a[i + 12]);
  }
  function pose(at = origin, turn = origin, scale = 1) {
    vec(at, 'at');
    vec(turn, 'turn');
    const [x, y, z] = turn.map((t) => t * DEG);
    const factors = typeof scale === 'number' ? [scale, scale, scale] : vec(scale, 'scale');
    requireThat(
      factors.every((k) => k > 0 && Number.isFinite(k)),
      'Scale must be positive'
    );
    const c = Math.cos,
      s = Math.sin;
    const rx = axes([1, 0, 0], [0, c(x), s(x)], [0, -s(x), c(x)]);
    const ry = axes([c(y), 0, -s(y)], [0, 1, 0], [s(y), 0, c(y)]);
    const rz = axes([c(z), s(z), 0], [-s(z), c(z), 0], [0, 0, 1], at);
    const result = multiply(rz, multiply(ry, rx));
    for (let j = 0; j < 3; ++j) for (let i = 0; i < 3; ++i) result[j * 4 + i] *= factors[j];
    return result;
  }
  function bounds(points) {
    const lo = [Infinity, Infinity, Infinity],
      hi = [-Infinity, -Infinity, -Infinity];
    for (const v of points)
      for (let i = 0; i < 3; i++) {
        lo[i] = Math.min(lo[i], v[i]);
        hi[i] = Math.max(hi[i], v[i]);
      }
    vec(lo, 'bounds');
    vec(hi, 'bounds');
    return { lo, hi, center: mid(lo, hi), size: minus(hi, lo), radius: length(minus(hi, lo)) / 2 };
  }
  function corners({ lo, hi }) {
    return Array.from({ length: 8 }, (_, mask) => lo.map((v, j) => (mask & (1 << j) ? hi[j] : v)));
  }
  function orient(yaw, pitch, roll = 0) {
    const a = yaw * DEG,
      b = pitch * DEG,
      r = roll * DEG;
    const right = [Math.cos(a), Math.sin(a), 0];
    const forward = [-Math.sin(a) * Math.cos(b), Math.cos(a) * Math.cos(b), -Math.sin(b)];
    const up = cross(right, forward);
    return {
      right: plus(times(right, Math.cos(r)), times(up, Math.sin(r))),
      up: plus(times(up, Math.cos(r)), times(right, -Math.sin(r))),
      forward,
    };
  }
  // The same rows define the GPU matrix, CSS projection and the inverse ray.
  function camera(spec, width, height) {
    const {
      target,
      yaw,
      pitch,
      distance,
      roll = 0,
      fov = 45,
      span,
      aspect = width / height,
      near = distance * 0.001,
      far = distance * 120,
    } = spec;
    vec(target, 'camera target');
    requireThat(
      [yaw, pitch, roll, distance, fov, near, far, width, height, aspect].every(Number.isFinite) &&
        width > 0 &&
        height > 0 &&
        aspect > 0 &&
        distance > 0 &&
        near > 0 &&
        far > near &&
        fov > 0 &&
        fov < 179,
      'Invalid camera dimensions, lens or clipping planes'
    );
    const ortho = span !== undefined;
    if (ortho) requireThat(Number.isFinite(span) && span > 0, 'Orthographic span must be positive');
    const { right, up, forward } = orient(yaw, pitch, roll);
    const eye = minus(target, times(forward, distance));
    const ratio = width / height;
    const compact = spec.compact ?? 1;
    requireThat(
      Number.isFinite(compact) && compact > 0 && compact <= 1,
      'Compact width must be in (0,1]'
    );
    const sx = (ortho ? span / 2 : Math.tan((fov * DEG) / 2)) * Math.max(compact, ratio / aspect);
    const sy = sx / ratio;
    const row = (v, k, offset = 0) => [...times(v, k), offset - dot(v, eye) * k];
    const rows = [
      row(right, 1 / sx),
      row(up, 1 / sy),
      ortho
        ? row(forward, 2 / (far - near), -(far + near) / (far - near))
        : row(forward, (far + near) / (far - near), (-2 * near * far) / (far - near)),
      ortho ? [0, 0, 0, 1] : row(forward, 1),
    ];
    const matrix = Array.from({ length: 16 }, (_, i) => rows[i % 4][Math.floor(i / 4)]);
    function project(point) {
      const v = minus(point, eye),
        depth = dot(v, forward);
      const d = ortho ? 1 : depth;
      return [
        width * 0.5 * (1 + dot(v, right) / (sx * d)),
        height * 0.5 * (1 - dot(v, up) / (sy * d)),
        depth,
      ];
    }
    function ray(px, py) {
      const offset = plus(
        times(right, ((2 * px) / width - 1) * sx),
        times(up, (1 - (2 * py) / height) * sy)
      );
      return ortho ? { o: plus(eye, offset), d: forward } : { o: eye, d: unit(plus(forward, offset)) };
    }
    function plane(px, py, z = 0) {
      const { o, d } = ray(px, py);
      if (Math.abs(d[2]) < 1e-10) return null;
      const t = (z - o[2]) / d[2];
      return t < 0 ? null : plus(o, times(d, t));
    }
    return {
      matrix,
      eye,
      right,
      up,
      forward,
      ortho,
      sx,
      sy,
      near,
      far,
      width,
      height,
      project,
      ray,
      plane,
    };
  }
  function frame(box, props = {}) {
    const spec = { target: box.center, yaw: 30, pitch: 26, aspect: 16 / 10, fov: 43, ...props };
    const { target, yaw, pitch, roll, fov, aspect, padding = 1.17 } = spec;
    const { right, up, forward } = orient(yaw, pitch, roll);
    const tan = Math.tan((fov * DEG) / 2);
    requireThat(Number.isFinite(padding) && padding >= 1, 'Padding must be at least 1');
    let distance = 0,
      span = 0;
    for (const q of corners(box)) {
      const d = minus(q, target);
      const edge = Math.max(Math.abs(dot(d, right)), aspect * Math.abs(dot(d, up))) * padding;
      distance = Math.max(distance, edge / tan - dot(d, forward));
      span = Math.max(span, edge * 2);
    }
    if (spec.span === 'auto') spec.span = span;
    spec.distance ??= Math.max(box.radius * 1.2, distance);
    return spec;
  }
  function triangleHit(ray, a, b, c) {
    const e = minus(b, a),
      f = minus(c, a),
      h = cross(ray.d, f),
      det = dot(e, h);
    if (Math.abs(det) < 1e-12 * length(e) * length(f)) return Infinity;
    const s = minus(ray.o, a),
      u = dot(s, h) / det;
    if (u < -1e-9 || u > 1 + 1e-9) return Infinity;
    const q = cross(s, e),
      v = dot(ray.d, q) / det;
    if (v < -1e-9 || u + v > 1 + 1e-9) return Infinity;
    const t = dot(f, q) / det;
    return t >= 0 ? t : Infinity;
  }
  function boxHit({ o, d }, { lo, hi }, limit) {
    let start = 0,
      end = limit;
    for (let i = 0; i < 3; ++i) {
      if (Math.abs(d[i]) < 1e-14) {
        if (o[i] < lo[i] || o[i] > hi[i]) return false;
      } else {
        const a = (lo[i] - o[i]) / d[i],
          b = (hi[i] - o[i]) / d[i];
        start = Math.max(start, Math.min(a, b));
        end = Math.min(end, Math.max(a, b));
        if (start > end) return false;
      }
    }
    return true;
  }
  return {
    DEG,
    plus,
    minus,
    times,
    mid,
    dot,
    cross,
    length,
    unit,
    vec,
    requireThat,
    clamp,
    basis,
    axes,
    identity,
    multiply,
    transform,
    pose,
    bounds,
    corners,
    orient,
    camera,
    frame,
    triangleHit,
    boxHit,
  };
})();
