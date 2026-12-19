// Offline interaction tests use real pointer events against the released documents.
// Install playwright-core as a development tool, or point HTML3D_PLAYWRIGHT at it.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';
import {
  digest,
  resource,
  reference,
  bundle,
  output,
} from '../skills/build-html-3d/scripts/source.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const { chromium } = createRequire(import.meta.url)(process.env.HTML3D_PLAYWRIGHT || 'playwright-core');
const exe = process.env.CHROME_PATH;
const browser = await chromium.launch({
  headless: true,
  ...(exe ? { executablePath: exe } : { channel: 'chrome' }),
});
const scratch = fs.mkdtempSync(path.join(root, '.html3d-test-'));
const copies = [];
function copy(name, bytes) {
  const file = path.join(scratch, name);
  output(file, bytes);
  copies.push(file);
  return file;
}
const errors = [],
  network = [],
  layouts = [];
const report = { browser: browser.version(), files: {}, errors, network, layouts };
try {
  const ctx = await browser.newContext({
    offline: true,
    reducedMotion: 'reduce',
    viewport: { width: 1280, height: 800 },
    deviceScaleFactor: 1,
    serviceWorkers: 'block',
  });
  const page = await ctx.newPage();
  page.setDefaultTimeout(12000);
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  ctx.on('request', (r) => {
    const u = r.url().split('#')[0];
    if (!u.startsWith('data:') && !copies.some((f) => pathToFileURL(f).href === u)) network.push(u);
  });
  const key = (k) => page.keyboard.press(k);
  const click = (selector) => page.locator(selector).click();
  const view = (id) => click('[data-view="' + id + '"]');
  async function settled() {
    await page.evaluate(
      () =>
        new Promise((resolve) =>
          requestAnimationFrame(() => requestAnimationFrame(() => resolve(true)))
        )
    );
  }
  async function start(file, fragment = '') {
    await page.goto(pathToFileURL(file).href + fragment);
    await page.waitForFunction(
      (hash) =>
        window.html3dError ||
        (window.html3d?.ready && (!hash || hash === '#compare' || '#' + html3d.view === hash)),
      fragment
    );
    assert.equal(await page.evaluate(() => window.html3dError), undefined);
    if (process.env.HTML3D_EXPECT_GPU) {
      const actual = await page.evaluate(() => {
        const gl = html3d.gl;
        const ext = gl.getExtension('WEBGL_debug_renderer_info');
        return ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : 'unknown';
      });
      assert.equal(actual, process.env.HTML3D_EXPECT_GPU, 'Unexpected browser suite renderer');
      report.renderer = actual;
    }
    assert.equal(await page.evaluate(() => html3d.gl.getError()), 0);
  }
  async function open(name) {
    const bytes = fs.readFileSync(path.join(root, 'examples', name + '.html'));
    const local = copy('Moved ' + name + '.html', bytes);
    await start(local);
    const count = await page.evaluate(() => html3d.scene.views.length);
    const data = (report.files[name] = { sha256: digest(bytes), viewCount: count });
    for (let i = 0; i < count; i++) {
      const info = await page.evaluate((i) => {
        const a = html3d;
        a.choose(i);
        a.render();
        return { coverage: a.coverage(), gl: a.gl.getError() };
      }, i);
      assert.equal(info.gl, 0);
      assert.ok(info.coverage.pixels > 0);
    }
    await key('0');
    await key('n');
    assert.equal(await page.evaluate(() => html3d.clay), true);
    await key('n');
    await key('h');
    assert.equal(await page.locator('#interface').isVisible(), false);
    await key('h');
    await click('#help');
    await key('Escape');
    await settled();
    for (const [width, height] of [
      [1440, 900],
      [1366, 768],
      [1024, 600],
      [768, 1024],
      [844, 390],
      [667, 375],
      [390, 844],
      [360, 640],
      [320, 568],
    ]) {
      await page.setViewportSize({ width, height });
      await settled();
      const result = await page.evaluate(() => {
        html3d.render();
        const cover = html3d.coverage(),
          [x, y, r, b] = cover.box;
        const controls = [...document.querySelectorAll('#interface button')].filter(
          (btn) => btn.offsetWidth
        );
        const bars = [...document.querySelectorAll('footer nav')].filter((n) => n.offsetWidth);
        return {
          width: innerWidth,
          height: innerHeight,
          margin: Math.min(x, y, cover.w - 1 - r, cover.h - 1 - b),
          clearance: Math.round(Math.min(...bars.map((n) => n.getBoundingClientRect().top)) - b - 1),
          clipped: controls
            .filter((btn) => btn.scrollWidth > btn.clientWidth + 1)
            .map((btn) => btn.textContent),
          error: html3d.gl.getError(),
        };
      });
      layouts.push({ name, ...result });
      assert.equal(result.error, 0);
      assert.deepEqual(result.clipped, []);
    }
    await page.setViewportSize({ width: 1280, height: 800 });
    await settled();
    data.canvas = await page.evaluate(() => html3d.coverage());
    if (process.argv.includes('--write-covers') && name !== 'starter') {
      await page.locator('#space').focus();
      if (name !== 'headland') await page.evaluate(() => html3d.setBare(true));
      await settled();
      const image = await page.screenshot({ type: 'jpeg', quality: 94 });
      data.cover = output(path.join(root, 'docs', name + '.jpg'), image, true);
      await page.evaluate(() => html3d.setBare(false));
      await settled();
    }
    return local;
  }
  async function aim(id, local = [0, 0, 0]) {
    const [x, y] = await page.evaluate(
      ({ id, local }) => {
        html3d.render();
        return html3d.camera.project(html3d.scene.point(id, local));
      },
      { id, local }
    );
    assert.equal(
      await page.evaluate(([x, y]) => document.elementFromPoint(x, y)?.id, [x, y]),
      'space',
      'HUD over ' + id
    );
    await page.mouse.click(x, y);
  }

  // A shallow ridge should shade the panel at its foot. A narrow rail well
  // above it used to leave several detached dark bands, even with shadows off.
  const panel = copy(
    'Contact shading.html',
    bundle(
      `
      s.set({ ui: false, shadows: 0, ambient: 0, intensity: 0 });
      const paint = { color: '#a0a0a0', emit: 1 };
      s.box('panel', [0, 0, -.05], [8, 5, .1], paint);
      s.box('ridge', [1, 0, .015], [.04, 2, .03], paint);
      s.box('rail', [2, 0, .24], [.04, 2, .02], { color: '#333333', emit: 1 });
      const top = { yaw: 0, pitch: 90, target: [0, 0, 0], distance: 10 };
      s.view('plan', 'Plan', { ...top, span: 10 });
      s.view('perspective', 'Perspective', { ...top, fov: 53 });
      `,
      'Contact shading'
    )
  );
  await start(panel);
  for (const id of ['plan', 'perspective']) {
    const { ridge, rail, error } = await page.evaluate((id) => {
      const a = html3d,
        gl = a.gl;
      a.choose(id);
      a.render();
      const w = gl.drawingBufferWidth;
      const row = new Uint8Array(w * 4);
      gl.readPixels(0, gl.drawingBufferHeight / 2, w, 1, gl.RGBA, gl.UNSIGNED_BYTE, row);
      const flat = row[4 * Math.floor(w / 2)];
      function profile(part) {
        const edge = Math.ceil(a.camera.project(a.scene.bounds(part).hi)[0]);
        return Array.from({ length: 32 }, (_, i) => flat - row[4 * (edge + i)]);
      }
      return { ridge: profile('ridge'), rail: profile('rail'), error: gl.getError() };
    }, id);
    assert.equal(error, 0);
    assert.ok(ridge[0] > 4, id + ' missing contact shading');
    assert.ok(ridge.slice(3).every((v) => Math.abs(v) <= 1), id + ' detached ridge shading');
    assert.ok(rail.every((v) => Math.abs(v) <= 1), id + ' projected rail copies');
  }

  const starter = await open('starter');
  await aim('bob');
  assert.equal(await page.evaluate(() => html3d.selection), 'weight');
  await click('#solo');
  assert.equal(await page.evaluate(() => html3d.scene.isolated), 'weight');
  await key('Escape');
  await key('Escape');
  assert.equal(await page.evaluate(() => html3d.selection), null);
  await page.mouse.move(620, 431);
  await page.mouse.down();
  await page.mouse.move(784, 377, { steps: 5 });
  await page.mouse.up();
  assert.notEqual(await page.evaluate(() => html3d.lens.yaw), 34);
  await start(starter, '#end');
  assert.equal(await page.evaluate(() => html3d.view), 'end');
  await key('0');
  await key('h');
  await settled();
  const plate = copy('Reference.png', await page.screenshot());
  const compare = copy(
    'Match.html',
    bundle(resource('assets/examples/starter.js'), 'Datum', reference(plate))
  );
  await start(compare, '#compare');
  assert.equal(await page.locator('#comparison').isVisible(), true);
  await page.locator('#divider').focus();
  await key('ArrowRight');
  assert.equal(await page.locator('#divider').inputValue(), '51');
  await key('Escape');
  assert.equal(await page.locator('#comparison').isVisible(), false);
  await view('end');
  await key('c');
  assert.equal(await page.evaluate(() => html3d.view), 'front');
  await key('c');
  assert.equal(await page.evaluate(() => html3d.view), 'end');

  await open('headland');
  const ports = async () =>
    page.evaluate(() => {
      const s = html3d.scene;
      const a = s.point('line-0', [0, 0, -0.5]),
        b = s.point('skiff', [0, -0.758, 0.188]);
      return [
        s.bounds('sea').lo[2],
        s.bounds('sea').hi[2],
        s.point('skiff')[2],
        s.point('plank-0')[2],
        s.math.length(s.math.minus(a, b)),
      ];
    });
  const low = await ports();
  await click('#actions button:first-child');
  const high = await ports();
  assert.ok(
    Math.abs(high[0] - low[0]) < 1e-6 && high[1] > low[1] && Math.abs(high[1] - high[2]) < 1e-6
  );
  assert.equal(high[3], low[3]);
  assert.ok(high[4] < 0.002);
  await click('#actions button:last-child');
  assert.ok(await page.evaluate(() => html3d.scene.node('light').mat.emit > 3));
  await click('#actions button:last-child');
  await click('#actions button:first-child');
  assert.deepEqual(await ports(), low);
  await open('orrery');
  const step = async (t) =>
    page.evaluate((t) => {
      html3d.setTime(t);
      return html3d.scene.node('outer').turn[2];
    }, t);
  const a = await step(1),
    b = await step(2);
  await click('#actions button');
  assert.equal(await step(2), b);
  assert.equal((await step(3)) - b, 4 * (b - a));
  await view('plan');
  assert.ok(
    await page.evaluate(() => {
      html3d.render();
      return html3d.camera.ortho;
    })
  );
  await open('signal');
  const sample = () => page.evaluate(() => html3d.scene.labels[0].text());
  const first = await sample();
  await key('d');
  assert.notEqual(await sample(), first);
  await view('map');
  await aim('sample-0', [0, 0, 0.5]);
  assert.match(await sample(), /^A1 /);
  await click('#actions button:first-child');
  assert.match(await sample(), /Set B/);
  await click('#actions button:last-child');
  const found = await page.evaluate(() => {
    const s = html3d.scene;
    const highest = Math.max(
      ...s.draws.filter((n) => n.id.startsWith('sample-')).map((n) => s.bounds(n.id).hi[2])
    );
    return Math.abs(s.point('cursor')[2] - highest) < 1e-7;
  });
  assert.ok(found);
  await open('fan');
  const pressed = () => page.locator('#actions button[aria-pressed=true]').innerText();
  for (const i of [2, 3, 1, 0]) {
    await aim('key-' + i, [0, 0, 0.77]);
    assert.equal(await pressed(), ['Stop', 'Low', 'Mid', 'High'][i]);
    const measured = await page.evaluate(() => {
      const a = html3d,
        s = a.scene,
        t = a.time;
      a.setPlaying(false);
      function read(t) {
        a.setTime(t);
        return s.node('rotor').turn[2];
      }
      const start = read(t + 1.6),
        end = read(t + 1.8);
      return ((start - end + 360) % 360) / 1.2;
    });
    assert.ok(Math.abs(measured - [0, 32, 59, 93][i]) < 1e-6);
  }
  await click('#actions button:last-child');
  await page.waitForFunction(() => html3d.playing);
  await page.evaluate(() => html3d.setTime(html3d.time + 1));
  await click('#actions button:first-child');
  const before = await page.evaluate(() => html3d.scene.node('rotor').turn[2]);
  await page.waitForFunction(() => !html3d.playing);
  assert.notEqual(await page.evaluate(() => html3d.scene.node('rotor').turn[2]), before);
  await key('3');
  assert.equal(await page.evaluate(() => html3d.view), 'side');
  await open('relay');
  const status = () => page.locator('#readout').innerText();
  const initial = await status();
  await aim('led-7');
  assert.notEqual(await status(), initial);
  await click('#actions button:first-child');
  assert.equal(await status(), initial);
  await page.locator('#space').focus();
  await key('d');
  await key('Enter');
  assert.notEqual(await status(), initial);
  await click('#actions button:last-child');
  assert.equal(await status(), initial);
  const clicks = await page.evaluate(() => {
    const s = html3d.scene;
    return s.draws
      .filter((n) => n.id.startsWith('led-'))
      .flatMap((n) => {
        const id = n.id.slice(4);
        // A solved socket is at its original local rotation. Read only the dial angles.
        const turns = (4 + s.node('rotary-' + id).turn[2] / 90) % 4;
        return Array(turns).fill(n.id);
      });
  });
  for (const id of clicks) {
    if ((await status()).startsWith('Circuit complete')) break;
    await aim(id);
  }
  assert.match(await status(), /^Circuit complete/);
  report.puzzle = await status();
  await click('#actions button:first-child');
  assert.doesNotMatch(await status(), /^Circuit complete/);
  await click('#actions button:last-child');
  assert.equal(await status(), initial);
  const missed = layouts.filter((x) => x.margin <= 0 || x.clearance <= 0);
  console.log({
    files: Object.keys(report.files),
    layouts: layouts.length,
    puzzle: report.puzzle,
    missed,
    network,
    errors,
  });
  assert.deepEqual(missed, []);
  assert.deepEqual(errors, []);
  assert.deepEqual(network, []);
  await browser.close();
  // Exercise the actual capture sequence on a still scene as well as the live controls above.
  const still = path.join(scratch, 'static');
  const preview = spawnSync(
    process.execPath,
    [
      path.join(root, 'skills/build-html-3d/scripts/preview.mjs'),
      path.join(root, 'examples/relay.html'),
      still,
      '--width',
      '960',
      '--height',
      '600',
    ],
    { encoding: 'utf8' }
  );
  try {
    assert.equal(preview.status, 0, preview.stderr);
    const result = JSON.parse(fs.readFileSync(path.join(still, 'report.json'), 'utf8'));
    assert.ok(result.ok && result.passes.includes('clay'));
    assert.equal(result.reference, false);
    assert.equal(result.screens.find((shot) => shot.name === 'clay').clay, true);
    assert.equal(result.screens.find((shot) => shot.name === 'orbit').clay, false);
    report.staticPreview = result.sha256;
  } finally {
    if (fs.existsSync(still)) {
      for (const name of fs.readdirSync(still)) fs.unlinkSync(path.join(still, name));
      fs.rmdirSync(still);
    }
  }
  report.ok = true;
} finally {
  if (browser.isConnected()) await browser.close();
  if (process.env.HTML3D_REPORT)
    output(process.env.HTML3D_REPORT, JSON.stringify(report, null, 2) + '\n');
  for (const f of copies) fs.unlinkSync(f);
  fs.rmdirSync(scratch);
}
