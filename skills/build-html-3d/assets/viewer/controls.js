function mount(s, fail) {
  const $ = (id) => document.getElementById(id);
  const canvas = $('space'),
    cfg = s.config;
  const animated = !!(s.hooks.frame || cfg.live);
  const reference = $('source').hasAttribute('src');
  let renderer = createRenderer(canvas, s);
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  let play = animated && cfg.playing && !motion.matches;
  motion.addEventListener('change', () => {
    if (motion.matches) setPlaying(false);
  });
  let current = 0,
    lens,
    cam,
    clock = 0,
    prior,
    request = 0,
    lost = false;
  let selected = null,
    saved = null,
    comparing = false,
    clay = false,
    bare = !cfg.ui;
  const icon = (path) => '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + path + '"/></svg>';
  document.title = cfg.title;
  document.documentElement.style.setProperty('--accent', cfg.accent);
  $('eyebrow').textContent = cfg.eyebrow;
  $('title').textContent = cfg.title;
  $('description').textContent = $('guideDescription').textContent = cfg.description;
  if (cfg.pickHelp) $('pickHelp').textContent = cfg.pickHelp;
  canvas.setAttribute('aria-label', cfg.title + ' / Interactive 3D view');
  $('reset').innerHTML = icon('M4 11a8 8 0 1 1 1.6 6.2M4 5v6h6');
  $('play').hidden = $('motionKey').hidden = $('motionHelp').hidden = !animated;
  $('compare').hidden = $('compareKey').hidden = $('compareHelp').hidden = !reference;
  const cameras = s.views.map((view, i) => {
    const b = document.createElement('button');
    b.textContent = view.label;
    b.dataset.view = view.id;
    b.onclick = () => choose(i);
    $('cameras').append(b);
    return b;
  });
  $('cameras').hidden = cameras.length < 2;
  const pins = s.labels.map(() => {
    const span = document.createElement('span');
    span.className = 'pin';
    $('labels').append(span);
    return span;
  });
  const buttons = [];
  function syncActions() {
    if (cfg.status) {
      $('readout').hidden = false;
      const text = String(cfg.status());
      if ($('readout').textContent !== text) $('readout').textContent = text;
    }
    s.actions.forEach((a, i) => {
      if (a.pressed) buttons[i].setAttribute('aria-pressed', String(!!a.pressed()));
    });
  }
  function sizeViewer() {
    // An opt-in layout allowance. Never reframe a comparison against a fixed plate.
    let reserve = 0;
    if (cfg.clearFooter && !bare && !comparing) {
      const y = Math.min(
        ...Array.from(
          document.querySelectorAll('footer .bar:not([hidden])'),
          (el) => el.getBoundingClientRect().top
        )
      );
      reserve = Math.max(0, Math.ceil(innerHeight - y - innerHeight * 0.091));
    }
    canvas.style.height = 'calc(100% - ' + reserve + 'px)';
    document.body.style.backgroundColor = cfg.horizon;
    repaint();
  }
  function refreshUI() {
    const focus = document.activeElement;
    const announcement = $('announcement');
    $('interface').hidden = bare;
    $('explore').hidden = comparing;
    $('description').hidden = current !== 0 || comparing || !!s.isolated;
    $('labels').hidden = bare || comparing || !!s.isolated || clay;
    $('clay').setAttribute('aria-pressed', String(clay));
    $('compare').setAttribute('aria-pressed', String(comparing));
    $('comparison').hidden = !comparing;
    $('play').setAttribute('aria-label', play ? 'Pause motion' : 'Play motion');
    $('play').innerHTML = icon(play ? 'M8 5v14M16 5v14' : 'M6 4v16l13-8Z');
    cameras.forEach((b, i) => b.setAttribute('aria-pressed', String(i === current && !s.isolated)));
    $('play').hidden = !animated || !!s.isolated || comparing;
    $('actions').hidden = !s.actions.length || !!s.isolated || comparing;
    $('selection').hidden = !selected || comparing;
    syncActions();
    sizeViewer();
    if (focus?.closest('[hidden]')) {
      if (bare) canvas.focus();
      else if (comparing) $('divider').focus();
      else $('explore').focus();
    }
    if (selected) {
      const n = s.node(selected);
      $('name').textContent = n.title || n.id;
      $('details').textContent = n.note || '';
      $('solo').textContent = s.isolated ? 'Show scene' : 'Isolate';
      const message = $('name').textContent + '. ' + $('details').textContent;
      if (announcement.textContent !== message) announcement.textContent = message;
    } else if (announcement.textContent) announcement.textContent = '';
  }
  function updateLabels() {
    if ($('labels').hidden) return;
    s.labels.forEach((l, i) => {
      const element = pins[i],
        point = s.point(l.id, l.local),
        [x, y, d] = cam.project(point);
      element.hidden =
        !s.node(l.id).shown ||
        d < cam.near ||
        d > cam.far ||
        x < 0 ||
        x > cam.width ||
        y < 0 ||
        y > cam.height ||
        (!!l.occlude && !s.visibleFrom(cam, point, l.ignore || []));
      if (!element.hidden) {
        const value = typeof l.text === 'function' ? l.text(clock) : l.text;
        if (element.textContent !== String(value)) element.textContent = value;
        element.style.left = x + 'px';
        element.style.top = y + 'px';
      }
    });
  }
  function repaint() {
    if (!request && !lost) request = requestAnimationFrame(frame);
  }
  function render() {
    const w = canvas.clientWidth,
      h = canvas.clientHeight;
    if (!w || !h || lost) return;
    const ratio = Math.min(
      devicePixelRatio || 1,
      cfg.maxDpr ?? 2,
      renderer.gl.getParameter(renderer.gl.MAX_RENDERBUFFER_SIZE) / Math.max(w, h)
    );
    const x = Math.max(1, Math.round(w * ratio)),
      y = Math.max(1, Math.round(h * ratio));
    if (canvas.width !== x || canvas.height !== y) {
      canvas.width = x;
      canvas.height = y;
    }
    cam = M.camera(lens, w, h);
    renderer.render(cam, clock, clay);
    updateLabels();
    api.frames++;
    if (!api.ready) {
      const gl = renderer.gl;
      const error = gl.getError();
      if (error !== gl.NO_ERROR) throw new Error('WebGL initialization error ' + error);
      api.ready = true;
      $('notice').hidden = true;
    }
  }
  function frame(now) {
    request = 0;
    const dt = prior === undefined ? 0 : Math.min(0.08, (now - prior) * 0.001);
    prior = now;
    const running = play && !comparing && !s.isolated && !$('guide').open && !$('inspector').open;
    if (running) {
      clock += dt;
      s.animate(clock, dt);
    }
    render();
    if (running) repaint();
  }
  function show(id) {
    if (s.isolated) isolate(null);
    selected = id;
    refreshUI();
    repaint();
  }
  function isolate(id) {
    prior = undefined;
    if (!id) {
      s.isolate();
      if (saved) lens = saved;
      saved = null;
    } else {
      if (!s.isolated) saved = lens;
      const box = s.bounds(id);
      selected = id;
      s.isolate(id);
      lens = M.frame(box, { yaw: 30, pitch: 24, fov: 42, padding: 1.39 });
    }
    refreshUI();
    repaint();
  }
  let returnView = null;
  function choose(i) {
    if (typeof i === 'string') i = s.views.findIndex((v) => v.id === i);
    if (!s.views[i]) throw new Error('Unknown view');
    if (s.isolated) isolate(null);
    selected = null;
    comparing = false;
    prior = undefined;
    returnView = null;
    current = i;
    lens = { ...s.views[i].spec };
    refreshUI();
    repaint();
  }
  function comparison(value) {
    if (!reference || !!value === comparing) return;
    if (value) {
      if (s.isolated) isolate(null);
      const previous = { current, lens, bare, clay };
      choose(0);
      returnView = previous;
      lens.compact = 1;
      bare = false;
      clay = false;
    } else if (returnView) {
      ({ current, lens, bare, clay } = returnView);
      returnView = null;
    }
    comparing = !!value;
    prior = undefined;
    refreshUI();
    repaint();
  }
  function setPlaying(value) {
    play = !!value && animated;
    prior = undefined;
    refreshUI();
    repaint();
  }
  function setClay(value) {
    if (comparing) comparison(false);
    clay = !!value;
    refreshUI();
    repaint();
  }
  function pick(x, y) {
    const r = cam.ray(x, y),
      d = M.dot(cam.forward, r.d);
    return s.firstHit(r, (n) => n.pick, cam.near / d, cam.far / d);
  }
  function click(x, y) {
    const hit = pick(x, y);
    if (s.hooks.pick?.(hit, { x, y, cam, viewer: api }) === true) {
      syncActions();
      repaint();
      return;
    }
    if (s.isolated) return;
    show(inspectable(hit?.part));
  }
  function inspectable(part) {
    let n = part;
    while (n && !n.title && !n.note && n.parent) n = n.parent;
    return n?.title || n?.note ? n.id : part?.id || null;
  }
  function rotate(dx, dy) {
    lens.yaw = (lens.yaw - dx * 0.31) % 360;
    lens.pitch = M.clamp(lens.pitch + dy * 0.31, -89.99, 89.99);
    repaint();
  }
  function pan(dx, dy) {
    const k = (2 * cam.sx * (cam.ortho ? 1 : lens.distance)) / cam.width;
    lens.target = M.plus(lens.target, M.plus(M.times(cam.right, -dx * k), M.times(cam.up, dy * k)));
    repaint();
  }
  function zoom(factor) {
    const key = lens.span === undefined ? 'distance' : 'span';
    const base = s.isolated ? M.length(s.bounds(s.isolated).size) : s.views[current].spec[key];
    lens[key] = M.clamp(lens[key] * factor, base * 0.025, base * 24);
    repaint();
  }
  const pointers = new Map();
  let tap = null;
  function gesture() {
    const [a, b] = pointers.values();
    if (!b) return { p: a, apart: 0 };
    return { p: M.mid(a, b), apart: Math.hypot(a[0] - b[0], a[1] - b[1]) };
  }
  const xy = (e) => [
    e.clientX - canvas.getBoundingClientRect().left,
    e.clientY - canvas.getBoundingClientRect().top,
  ];
  canvas.addEventListener('pointerdown', (e) => {
    if (!cam || e.button > 2) return;
    canvas.focus({ preventScroll: true });
    canvas.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId, xy(e));
    tap = pointers.size === 1 && e.button === 0 ? xy(e) : null;
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!pointers.has(e.pointerId)) return;
    const old = gesture(),
      p = xy(e);
    pointers.set(e.pointerId, p);
    if (tap && M.length(M.minus(tap, p)) < 4) return;
    tap = null;
    if (cfg.orbit === false) return;
    const next = gesture(),
      delta = M.minus(next.p, old.p);
    if (old.apart > 0 || e.shiftKey || e.buttons & 6) {
      pan(...delta);
      if (next.apart > 0 && old.apart > 0) zoom(old.apart / next.apart);
    } else rotate(...delta);
  });
  function release(e) {
    const valid = tap && pointers.size === 1 && e.type === 'pointerup';
    pointers.delete(e.pointerId);
    tap = null;
    if (valid) click(...xy(e));
  }
  for (const k of ['pointerup', 'pointercancel', 'lostpointercapture'])
    canvas.addEventListener(k, release);
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  canvas.addEventListener(
    'wheel',
    (e) => {
      if (e.ctrlKey || !cam || cfg.orbit === false) return;
      e.preventDefault();
      const unit = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? canvas.clientHeight : 1;
      zoom(Math.exp(M.clamp(e.deltaY * unit * 0.0012, -0.8, 0.8)));
    },
    { passive: false }
  );
  function explore() {
    if (comparing) return;
    if (bare) {
      bare = false;
      refreshUI();
    }
    const list = $('parts');
    list.replaceChildren();
    s.update();
    const ids = new Set(s.draws.filter(n => n.shown && n.pick).map(inspectable));
    for (const id of ids) {
      const title = s.node(id).title;
      list.add(new Option(title ? title + ' (' + id + ')' : id, id));
    }
    if (ids.has(selected)) list.value = selected;
    list.disabled = $('inspect').querySelector('button').disabled = !ids.size;
    if (!ids.size) list.add(new Option('No selectable parts'));
    $('inspector').showModal();
    if (ids.size) list.focus();
  }
  $('explore').onclick = explore;
  $('inspect').onsubmit = (e) => {
    e.preventDefault();
    $('inspector').close();
    show($('parts').value);
    $('solo').focus();
  };
  if (cfg.orbit !== false) {
    for (const [label, move] of [['Orbit', rotate], ['Pan', pan], ['Zoom', zoom]]) {
      const row = document.createElement('div');
      row.textContent = label;
      const steps = move === zoom ? { In: [0.88], Out: [1.14] }
        : { Left: [24, 0], Right: [-24, 0], Up: [0, 24], Down: [0, -24] };
      for (const [name, args] of Object.entries(steps)) {
        const b = document.createElement('button');
        b.textContent = name;
        b.setAttribute('aria-label', label + ' ' + name);
        b.onclick = () => move(...args);
        row.append(b);
      }
      $('moves').append(row);
    }
  }
  function help() {
    $('guide').showModal();
  }
  $('inspector').onclose = $('guide').onclose = () => {
    prior = undefined;
    repaint();
  };
  $('play').onclick = () => setPlaying(!play);
  $('reset').onclick = () => choose(0);
  $('clay').onclick = () => setClay(!clay);
  $('compare').onclick = () => comparison(!comparing);
  $('divider').oninput = (e) => $('comparison').style.setProperty('--cut', e.target.value + '%');
  $('help').onclick = help;
  $('clear').onclick = () => show(null);
  $('solo').onclick = () => isolate(s.isolated ? null : selected);
  window.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.altKey || e.metaKey || $('guide').open || $('inspector').open) return;
    const key = e.key.toLowerCase();
    if (e.target.matches('button') && (key === ' ' || key === 'enter')) return;
    if (e.target.matches('input') && key !== 'escape' && key !== 'c') return;
    if (s.hooks.key?.(e, api) === true) {
      e.preventDefault();
      syncActions();
      repaint();
      return;
    }
    if (key === 'escape') {
      if (comparing) comparison(false);
      else if (s.isolated) isolate(null);
      else if (selected) show(null);
      else {
        bare = !cfg.ui;
        refreshUI();
        repaint();
      }
    } else if (key === '0') choose(0);
    else if (/^[1-9]$/.test(key) && s.views[+key - 1]) choose(+key - 1);
    else if (key === 'n') setClay(!clay);
    else if (key === 'c') comparison(!comparing);
    else if (key === 'h') {
      bare = !bare;
      refreshUI();
      repaint();
    } else if (key === ' ' && !s.isolated && !comparing) setPlaying(!play);
    else if (key === '?') help();
    else if (key === 'p') explore();
    else if (cfg.orbit !== false && !comparing) {
      const move = e.shiftKey ? pan : rotate;
      if (key === 'arrowleft') move(15, 0);
      else if (key === 'arrowright') move(-15, 0);
      else if (key === 'arrowup') move(0, 15);
      else if (key === 'arrowdown') move(0, -15);
      else if (key === '+' || key === '=') zoom(0.88);
      else if (key === '-') zoom(1.14);
      else return;
    } else return;
    e.preventDefault();
  });
  const api = (window.html3d = {
    ready: false,
    frames: 0,
    scene: s,
    render,
    repaint,
    pick,
    choose,
    comparison,
    isolate,
    show,
    coverage: () => renderer.coverage(),
    get camera() {
      return cam;
    },
    get time() {
      return clock;
    },
    get playing() {
      return play;
    },
    get gl() {
      return renderer.gl;
    },
    get clay() {
      return clay;
    },
    get selection() {
      return selected;
    },
    get view() {
      return s.views[current].id;
    },
    get lens() {
      return { ...lens, target: [...lens.target] };
    },
    setPlaying,
    setClay,
    syncActions,
    setTime(t) {
      M.requireThat(Number.isFinite(t), 'Time must be finite');
      clock = t;
      s.animate(t, 0);
      prior = undefined;
      repaint();
    },
    setBare(value) {
      bare = !!value;
      refreshUI();
      repaint();
    },
  });
  for (const action of s.actions) {
    const b = document.createElement('button');
    b.textContent = action.label;
    buttons.push(b);
    b.onclick = () => {
      action.run(api, b);
      syncActions();
      sizeViewer();
    };
    $('actions').hidden = false;
    $('actions').append(b);
  }
  window.addEventListener('resize', sizeViewer);
  $('actions').setAttribute('aria-label', cfg.actionsLabel || 'Scene actions');
  document.addEventListener('visibilitychange', () => {
    prior = undefined;
    repaint();
  });
  canvas.addEventListener('webglcontextlost', (e) => {
    e.preventDefault();
    lost = true;
    cancelAnimationFrame(request);
    request = 0;
    api.ready = false;
    $('notice').textContent =
      'Graphics temporarily unavailable. Waiting for the browser to restore the scene.';
    $('notice').hidden = false;
  });
  canvas.addEventListener('webglcontextrestored', () => {
    try {
      renderer = createRenderer(canvas, s);
      lost = false;
      prior = undefined;
      repaint();
    } catch (e) {
      fail(e);
    }
  });
  if (reference) {
    const image = $('source');
    image.onerror = () => fail(new Error('Cannot decode the reference image'));
    image
      .decode()
      .then(() => {
        const aspect = image.naturalWidth / image.naturalHeight;
        if (Math.abs(aspect - s.views[0].spec.aspect) * image.naturalHeight > 1.01)
          fail(new Error('Match the first camera aspect to the reference image before comparing.'));
      })
      .catch(fail);
  }
  function followLocation() {
    const preset = s.views.findIndex((v) => '#' + encodeURIComponent(v.id) === location.hash);
    choose(preset === -1 ? 0 : preset);
    if (location.hash === '#compare') comparison(true);
  }
  window.addEventListener('hashchange', followLocation);
  followLocation();
}
