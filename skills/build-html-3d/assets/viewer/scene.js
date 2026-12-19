// A scene is ordinary, editable JavaScript. Only the viewer touches the DOM or WebGL.
function createScene(author) {
  const { plus, minus, times, unit, vec, requireThat: ok, transform, multiply, pose } = M;
  const G = Geometry;
  const config = {
    title: 'Spatial study',
    eyebrow: '',
    description: '',
    accent: '#ffbb68',
    sky: '#25323e',
    horizon: '#0d131c',
    sun: [-4, -4, 7],
    light: '#fff1db',
    ambient: 0.48,
    intensity: 1.08,
    shadows: 1536,
    exposure: 1,
    ui: true,
    playing: true,
  };
  const nodes = new Map(),
    cache = new Map(),
    views = [],
    checks = [],
    actions = [],
    labels = [],
    draws = [];
  const hooks = {};
  let parent = null,
    revision = 0,
    last = -1,
    seed = 1,
    solo = null;
  const origin = [0, 0, 0];
  function color(hex) {
    ok(/^#[a-f0-9]{6}$/i.test(hex), 'Expected a six-digit hex color, got ' + hex);
    return hex
      .slice(1)
      .match(/../g)
      .map((x) => parseInt(x, 16) / 255);
  }
  function finish(m) {
    const opts = typeof m === 'string' ? { color: m } : m;
    const result = { metal: 0, roughness: 0.55, emit: 0, grain: 0, pattern: 'plain', ...opts };
    result.rgb = color(result.color);
    ok(['plain', 'stone', 'wood', 'brushed'].includes(result.pattern), 'Unknown surface pattern');
    for (const k of ['roughness', 'metal', 'grain']) {
      const v = result[k];
      ok(Number.isFinite(v) && v >= 0 && v <= 1, k + ' must lie between zero and one');
    }
    ok(Number.isFinite(result.emit) && result.emit >= 0, 'Invalid emission strength');
    return result;
  }
  function node(id) {
    const n = nodes.get(id);
    ok(n, 'Unknown part ' + id);
    return n;
  }
  function local(n) {
    if (!n.axis) return pose(n.at, n.turn, n.scale);
    const tilt = M.axes(...M.basis(n.axis, n.hint));
    return multiply(multiply(pose(n.at, n.turn), tilt), pose(origin, origin, n.scale));
  }
  function add(id, opts, mesh, mat) {
    ok(typeof id === 'string' && id.trim() && !nodes.has(id), 'Missing or duplicate ID ' + id);
    const n = {
      id,
      parent,
      mesh,
      mat: mesh ? finish(mat) : null,
      at: opts.at ?? origin,
      turn: opts.turn ?? origin,
      scale: opts.scale ?? 1,
      axis: opts.axis,
      hint: opts.hint,
      visible: opts.visible ?? true,
      cast: opts.cast ?? true,
      title: opts.title,
      note: opts.note,
      pick: opts.pick ?? true,
      tag: opts.tag ?? 0,
    };
    ok(
      Number.isFinite(n.tag) && typeof n.cast === 'boolean',
      'Invalid tag or shadow setting for ' + id
    );
    n.local = local(n);
    nodes.set(id, n);
    if (mesh) draws.push(n);
    revision++;
    return n;
  }
  function make(id, type, args, factory, options, mat, defaultCrease = 0) {
    try {
      const crease = options.crease ?? defaultCrease,
        open = !!options.open;
      const key = type && JSON.stringify([type, args, crease, open]);
      let mesh = key && cache.get(key);
      if (!mesh) {
        mesh = G.prepare(factory(), { crease, open });
        if (key) cache.set(key, mesh);
      }
      return add(id, options, mesh, mat);
    } catch (e) {
      throw new Error('Part "' + id + '": ' + e.message);
    }
  }
  function update() {
    if (last === revision) return;
    for (const n of nodes.values()) {
      n.world = n.parent ? multiply(n.parent.world, n.local) : n.local;
      n.shown = n.visible && (!n.parent || n.parent.shown);
      if (n.mesh && solo && !inside(n, solo)) n.shown = false;
      if (n.mesh) n.box = M.bounds(M.corners(n.mesh.bounds).map((p) => transform(n.world, p)));
    }
    last = revision;
  }
  function inside(n, id) {
    for (; n; n = n.parent) if (n.id === id) return true;
    return false;
  }
  function cornersOf(id, tight = true) {
    update();
    if (id !== undefined) node(id);
    const parts = draws.filter((n) => (id === undefined ? n.shown : inside(n, id)));
    return parts.flatMap((n) =>
      tight ? n.mesh.vertices.map((p) => transform(n.world, p)) : M.corners(n.box)
    );
  }
  function firstHit(ray, filter = () => true, min = 0, max = Infinity) {
    update();
    const r = { o: vec(ray.o), d: unit(vec(ray.d)) };
    let nearest = null;
    for (const n of draws) {
      if (!n.shown || !filter(n) || !M.boxHit(r, n.box, max)) continue;
      const vertices = n.mesh.vertices.map((p) => transform(n.world, p));
      for (const [i, j, k] of n.mesh.faces) {
        const t = M.triangleHit(r, vertices[i], vertices[j], vertices[k]);
        if (t >= min && t < max) {
          max = t;
          nearest = { id: n.id, t, point: plus(r.o, times(r.d, t)), part: n };
        }
      }
    }
    return nearest;
  }
  function visibleFrom(cam, point, ignore = []) {
    const [u, v, z] = cam.project(point);
    if (z < cam.near || z > cam.far || u < 0 || v < 0 || u > cam.width || v > cam.height) return false;
    const ray = cam.ray(u, v),
      d = M.dot(ray.d, cam.forward);
    return !firstHit(
      ray,
      (n) => !ignore.some((id) => inside(n, id)),
      cam.near / d,
      (z - cam.near * 0.001) / d
    );
  }
  function change(id, delta) {
    const n = node(id);
    for (const k of ['at', 'turn', 'scale', 'visible']) if (delta[k] !== undefined) n[k] = delta[k];
    if (delta.material !== undefined) {
      ok(n.mesh, 'Change materials on a mesh rather than a group');
      n.mat = finish(delta.material);
    }
    n.local = local(n);
    revision++;
  }
  const s = {
    math: M,
    config,
    nodes,
    draws,
    views,
    actions,
    labels,
    hooks,
    checks,
    get revision() {
      return revision;
    },
    get isolated() {
      return solo;
    },
    isolate(id = null) {
      if (id !== null) node(id);
      solo = id;
      revision++;
    },
    set(values) {
      Object.assign(config, values);
    },
    seed(value) {
      ok(Number.isInteger(value), 'Seed must be an integer');
      seed = value >>> 0;
    },
    random() {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 4294967296;
    },
    view(id, label, camera = {}) {
      ok(id && !views.some((v) => v.id === id), 'Missing or duplicate view ' + id);
      views.push({ id, label, spec: camera });
    },
    group(id, options, fn) {
      if (typeof options === 'function') {
        fn = options;
        options = {};
      }
      const prev = parent;
      parent = add(id, options, null, null);
      try {
        fn();
      } finally {
        parent = prev;
      }
    },
    box(id, at, size, mat, opts = {}) {
      const bevel = opts.bevel ?? 0;
      return make(id, 'box', [size, bevel], () => G.box(size, bevel), { ...opts, at }, mat);
    },
    beam(id, a, b, width, depth, mat, opts = {}) {
      const d = minus(vec(b), vec(a));
      return s.box(id, M.mid(a, b), [width, depth, M.length(d)], mat, { ...opts, axis: d });
    },
    lathe(id, at, profile, mat, opts = {}) {
      const { segments = 32, closed = false } = opts;
      return make(
        id,
        'lathe',
        [profile, segments, closed],
        () => G.lathe(profile, segments, closed),
        { ...opts, at },
        mat,
        50
      );
    },
    rod(id, a, b, r, mat, opts = {}) {
      const d = minus(vec(b), vec(a)),
        half = M.length(d) / 2;
      return s.lathe(
        id,
        M.mid(a, b),
        [
          [r, -half],
          [opts.end ?? r, half],
        ],
        mat,
        { segments: 16, ...opts, axis: d }
      );
    },
    sphere(id, at, r, mat, opts = {}) {
      const { segments = 24, rows = 12 } = opts;
      return make(
        id,
        'sphere',
        [segments, rows],
        () => G.sphere(segments, rows),
        { ...opts, at, scale: r },
        mat,
        90
      );
    },
    ring(id, at, radius, tube, mat, opts = {}) {
      const { segments = 48, sides = 10 } = opts;
      return make(
        id,
        'ring',
        [radius, tube, segments, sides],
        () => G.ring(radius, tube, segments, sides),
        { ...opts, at },
        mat,
        90
      );
    },
    tube(id, points, radii, mat, opts = {}) {
      return make(id, null, [], () => G.sweep(points, radii, opts.segments), opts, mat, 62);
    },
    extrude(id, points, bottom, top, mat, opts = {}) {
      return make(id, 'prism', [points, bottom, top], () => G.extrude(points, bottom, top), opts, mat);
    },
    mesh(id, vertices, faces, mat, opts = {}) {
      return make(id, null, [], () => ({ vertices, faces }), opts, mat);
    },
    pose: change,
    update,
    node,
    inside,
    firstHit,
    visibleFrom,
    region(cam, polygon, opts) {
      return regionVisibility(s, cam, polygon, opts);
    },
    bounds(id) {
      return M.bounds(cornersOf(id));
    },
    point(id, local = origin) {
      update();
      return transform(node(id).world, vec(local));
    },
    label(id, local, text, opts = {}) {
      labels.push({ id, local: vec(local), text, ...opts });
    },
    onFrame(fn) {
      hooks.frame = fn;
    },
    onPick(fn) {
      hooks.pick = fn;
    },
    onKey(fn) {
      hooks.key = fn;
    },
    action(label, run, options = {}) {
      actions.push({ label, run, pressed: options.pressed });
    },
    test(label, run) {
      checks.push({ label, run });
    },
    expect: ok,
    color,
    animate(seconds, delta) {
      hooks.frame?.(seconds, delta);
      update();
    },
  };
  author(s);
  ok(draws.length, 'The scene contains no meshes');
  for (const k of ['sky', 'horizon', 'accent', 'light']) color(config[k]);
  unit(vec(config.sun, 'sun'));
  for (const k of ['ambient', 'intensity', 'exposure'])
    ok(Number.isFinite(config[k]) && config[k] >= 0, 'Invalid ' + k);
  ok(
    Number.isInteger(config.shadows) && config.shadows >= 0,
    'Shadow map size must be a nonnegative integer'
  );
  s.animate(0, 0);
  s.initial = M.bounds(cornersOf(undefined, false));
  if (!views.length) s.view('home', 'Overview');
  for (const v of views) {
    v.spec = M.frame(s.initial, v.spec);
    M.camera(v.spec, 1600, 1000);
  }
  for (const l of labels) node(l.id);
  s.camera = (id = views[0].id, width = 1600, height = 1000) => {
    const v = views.find((v) => v.id === id);
    ok(v, 'Unknown view ' + id);
    return M.camera(v.spec, width, height);
  };
  return s;
}
