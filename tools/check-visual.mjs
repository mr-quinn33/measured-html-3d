import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { parseArgs } from 'node:util';
import { fileURLToPath } from 'node:url';

const { values } = parseArgs({
  options: {
    full: { type: 'boolean' },
    hardware: { type: 'boolean' },
    out: { type: 'string' },
    baseline: { type: 'string' },
  },
});
if (values.baseline) assert.ok(values.out, 'Diff review requires --out');
if (values.out) fs.mkdirSync(values.out);
const root = new URL('../', import.meta.url);
const { chromium } = createRequire(import.meta.url)(process.env.HTML3D_PLAYWRIGHT || 'playwright-core');
const browser = await chromium.launch({
  ...(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : { channel: 'chrome' }),
});
const report = { browser: browser.version(), captures: {}, errors: 0, requests: 0 };
const limit = 5 * 1024 * 1024;
const file = new URL('examples/orrery.html', root).href;
try {
  const page = await browser.newPage({
    offline: true,
    serviceWorkers: 'block',
    reducedMotion: 'reduce',
    hasTouch: true,
    viewport: { width: 800, height: 540 },
    deviceScaleFactor: 2,
  });
  page.setDefaultTimeout(15000);
  page.on('pageerror', () => report.errors++);
  page.on('console', (m) => {
    if (m.type() === 'error' || /shader.*(fail|error)/i.test(m.text())) report.errors++;
  });
  page.on('request', (r) => {
    if (r.url() !== file && !r.url().startsWith('data:')) report.requests++;
  });
  await page.goto(file);
  await page.waitForFunction(() => window.html3d?.ready || window.html3dError);
  report.gpu = await page.evaluate(() => {
    const gl = html3d.gl;
    if (!(gl instanceof WebGL2RenderingContext)) throw Error('WebGL 2 required');
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    return ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : 'unknown';
  });
  console.log(report.browser, report.gpu);
  const software = /swiftshader|llvmpipe|software|basic render|warp|lavapipe|virtual|softpipe/i;
  report.hardwareCandidate = !software.test(report.gpu) && /NVIDIA|AMD|Radeon|Intel|Apple M/i.test(report.gpu);
  if (values.hardware) assert.ok(report.hardwareCandidate, 'No recognized hardware renderer');
  assert.equal(await page.evaluate(() => html3d.playing), false);

  async function capture(name) {
    const stats = await page.evaluate(() => {
      const a = html3d, gl = a.gl;
      a.render();
      const { width, height, clientWidth } = gl.canvas;
      const row = new Uint8Array(width * 4);
      const colors = new Set();
      for (let y = 0; y < height; y += Math.ceil(height / 12)) {
        gl.readPixels(0, y, width, 1, gl.RGBA, gl.UNSIGNED_BYTE, row);
        for (const value of new Uint32Array(row.buffer)) colors.add(value);
      }
      return { colors: colors.size, width, height, ratio: width / clientWidth, error: gl.getError() };
    });
    assert.equal(stats.error, 0);
    assert.equal(stats.ratio, 2);
    assert.ok(stats.colors > 16, 'Blank canvas');
    report.captures[name] = stats;
    if (!values.out) return;
    const png = await page.screenshot();
    assert.ok(png.length <= limit);
    fs.writeFileSync(path.join(values.out, name + '.png'), png, { flag: 'wx' });
    if (!values.baseline || name === 'moving') return;
    const base = path.join(values.baseline, name + '.png');
    assert.ok(fs.statSync(base).size <= limit);
    const diff = await page.evaluate(async (sources) => {
      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d');
      const frames = [];
      for (const src of sources) {
        const img = new Image();
        img.src = 'data:image/png;base64,' + src;
        await img.decode();
        if (img.width !== innerWidth * 2 || img.height !== innerHeight * 2) throw Error('Baseline size');
        canvas.width = img.width;
        canvas.height = img.height;
        ctx.drawImage(img, 0, 0);
        frames.push(ctx.getImageData(0, 0, img.width, img.height));
      }
      const [a, b] = frames.map((f) => f.data);
      let count = 0;
      for (let i = 0; i < a.length; i += 4) {
        const hit = [0, 1, 2].some((j) => Math.abs(a[i+j] - b[i+j]) > 8);
        if (hit) count++;
        a[i] = hit ? 255 : 0;
        a[i+1] = a[i+2] = 0;
      }
      ctx.putImageData(frames[0], 0, 0);
      return { count, mask: canvas.toDataURL().split(',')[1] };
    }, [png.toString('base64'), fs.readFileSync(base).toString('base64')]);
    stats.changed = diff.count;
    const mask = Buffer.from(diff.mask, 'base64');
    assert.ok(mask.length <= limit);
    fs.writeFileSync(path.join(values.out, name + '-diff.png'), mask, { flag: 'wx' });
  }
  await capture('home');
  if (values.full) {
    await page.locator('#space').focus();
    await page.keyboard.press('2');
    await page.waitForFunction(() => html3d.view === html3d.scene.views[1].id);
    await capture('alternate');
    await page.locator('#clay').tap();
    assert.equal(await page.evaluate(() => html3d.clay), true);
    await capture('clay');
    await page.keyboard.press('n');
    await page.keyboard.press('0');
    await page.setViewportSize({ width: 390, height: 844 });
    await page.waitForFunction(() => html3d.gl.canvas.width === 780);
    await capture('narrow');
    await page.evaluate(() => {
      window.loss = html3d.gl.getExtension('WEBGL_lose_context');
      loss.loseContext();
    });
    await page.waitForFunction(() => !html3d.ready);
    await page.evaluate(() => loss.restoreContext());
    await page.waitForFunction(() => html3d.ready);
    await capture('restored');
    await page.locator('#play').tap();
    await page.waitForFunction(() => html3d.playing && html3d.time > 0.1);
    await capture('moving');
  }
  assert.equal(report.errors, 0);
  assert.equal(report.requests, 0);
} finally {
  await browser.close();
  if (values.out) fs.writeFileSync(path.join(values.out, 'visual.json'), JSON.stringify(report, null, 2));
}
if (values.full) {
  for (const script of ['tests/browser.mjs', 'tests/visual/regressions.mjs']) {
    const result = spawnSync(process.execPath, [fileURLToPath(new URL(script, root))], {
      timeout: 300000, stdio: 'inherit',
      env: { ...process.env, HTML3D_EXPECT_GPU: values.hardware ? report.gpu : '' },
    });
    assert.equal(result.status, 0, script);
  }
}
for (const shot of Object.values(report.captures)) {
  assert.ok(!shot.changed, 'Review changed pixels before accepting a new baseline');
}
console.log('Visual checks passed');
