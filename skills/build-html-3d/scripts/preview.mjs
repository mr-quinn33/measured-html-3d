#!/usr/bin/env node
// Optional browser proof for a trusted local scene. Requires Playwright and a Chromium browser.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { parseArgs } from 'node:util';
import { pathToFileURL } from 'node:url';
import { audit, digest, read, output } from './source.mjs';

function automation() {
  const here = createRequire(import.meta.url);
  const project = createRequire(path.resolve('package.json'));
  if (process.env.HTML3D_PLAYWRIGHT) return here(process.env.HTML3D_PLAYWRIGHT);
  for (const request of [here, project])
    for (const name of ['playwright-core', 'playwright']) {
      try {
        return request(name);
      } catch (e) {
        if (e.code !== 'MODULE_NOT_FOUND') throw e;
      }
    }
  throw Error(
    'Browser preview needs playwright-core or playwright in the project, plus Chrome. See references/testing.md.'
  );
}

async function main() {
  const { positionals, values } = parseArgs({
    allowPositionals: true,
    options: {
      browser: { type: 'string' },
      width: { type: 'string', default: '1440' },
      height: { type: 'string', default: '900' },
      frames: { type: 'string', default: '0' },
      help: { type: 'boolean', short: 'h' },
    },
  });
  if (values.help || positionals.length !== 2) {
    console.log(
      'node preview.mjs scene.html NEW_FOLDER [--browser PATH] [--width 1440 --height 900] [--frames 120]'
    );
    if (!values.help) process.exitCode = 1;
    return;
  }
  const [file, dir] = positionals;
  const width = Number(values.width),
    height = Number(values.height),
    frames = Number(values.frames);
  if (![width, height, frames].every(Number.isInteger) || width < 1 || height < 1 || frames < 0)
    throw Error('Use positive integer dimensions and a nonnegative frame count');
  const artifact = fs.readFileSync(file);
  const template = audit(read(file));
  if (fs.existsSync(dir)) throw Error('Choose a new directory to preserve previous evidence');
  const { chromium } = automation();
  const executablePath = values.browser || process.env.CHROME_PATH;
  const browser = await chromium.launch({
    headless: true,
    ...(executablePath ? { executablePath } : { channel: 'chrome' }),
  });
  let created = false;
  const report = {
    file: path.basename(file),
    sha256: digest(artifact),
    browser: browser.version(),
    passes: [],
    screens: [],
    reference: template.reference,
    errors: [],
    network: [],
  };
  try {
    fs.mkdirSync(dir);
    created = true;
    const ctx = await browser.newContext({
      viewport: { width, height },
      deviceScaleFactor: 1,
      offline: true,
      serviceWorkers: 'block',
      reducedMotion: 'reduce',
    });
    const page = await ctx.newPage();
    page.on('pageerror', (e) => report.errors.push(e.message));
    page.on('console', (m) => {
      if (m.type() === 'error') report.errors.push(m.text().slice(0, 280));
    });
    ctx.on('request', (r) => {
      const url = r.url();
      if (!url.startsWith('data:') && url !== pathToFileURL(path.resolve(file)).href)
        report.network.push(new URL(url).protocol);
    });
    await page.goto(pathToFileURL(path.resolve(file)).href);
    await page.waitForFunction(() => window.html3d?.ready || window.html3dError);
    const failure = await page.evaluate(() => window.html3dError);
    if (failure) throw Error(failure);
    const { views, motion } = await page.evaluate(() => {
      const api = window.html3d;
      api.setPlaying(false);
      api.setTime(0);
      return {
        views: api.scene.views.map((v) => v.id),
        motion: !!(api.scene.hooks.frame || api.scene.config.live),
      };
    });
    const shot = async (name, options = {}) => {
      const snapshot = await page.evaluate(async (opt) => {
        const api = window.html3d;
        if (opt.view !== undefined) api.choose(opt.view);
        if (opt.time !== undefined) api.setTime(opt.time);
        api.setClay(!!opt.clay);
        api.setBare(!!opt.bare);
        if (opt.compare) {
          api.comparison(true);
          await document.getElementById('source').decode();
        }
        api.render();
        await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
        const coverage = api.coverage();
        return {
          view: api.view,
          time: api.time,
          clay: api.clay,
          coverage,
          gl: api.gl.getError(),
          lost: api.gl.isContextLost(),
        };
      }, options);
      if (snapshot.gl || snapshot.lost || !snapshot.coverage.pixels)
        throw Error('Invalid render at ' + name);
      const img = await page.screenshot();
      report.screens.push({ name, ...snapshot, ...output(path.join(dir, name + '.png'), img) });
      return img;
    };
    await shot('home', { view: 0 });
    const home = await shot('view-01', { view: 0, bare: true });
    for (let i = 1; i < views.length; i++)
      await shot('view-' + String(i + 1).padStart(2, '0'), { view: i, bare: true });
    await shot('clay', { view: 0, clay: true, bare: true });
    if (motion) {
      const second = await shot('motion', { view: 0, time: 1.17, bare: true });
      report.sampledMotion = !second.equals(home);
    }
    if (template.reference) await shot('comparison', { view: 0, time: 0, compare: true });
    await page.evaluate(() => {
      html3d.choose(0);
      // A static scene without a reference finishes the shot list in clay mode.
      html3d.setClay(false);
      html3d.setBare(false);
    });
    await page.keyboard.press('n');
    if (!(await page.evaluate(() => html3d.clay))) throw Error('Clay shortcut unavailable');
    await page.keyboard.press('n');
    if (await page.evaluate(() => html3d.clay)) throw Error('Clay shortcut did not restore materials');
    await page.mouse.move(width * 0.47, height * 0.5);
    await page.mouse.down();
    await page.mouse.move(width * 0.61, height * 0.42, { steps: 6 });
    await page.mouse.up();
    if (await page.evaluate(() => html3d.scene.config.orbit !== false)) {
      const changed = await page.evaluate(() => html3d.lens.yaw !== html3d.scene.views[0].spec.yaw);
      if (!changed) throw Error('Orbit did not change camera');
      await shot('orbit', { bare: true });
    }
    await page.keyboard.press('0');
    if (frames > 0) {
      report.cadence = await page.evaluate(async (count) => {
        const api = window.html3d;
        api.setBare(true);
        api.setPlaying(true);
        const next = () => new Promise((resolve) => requestAnimationFrame(resolve));
        for (let i = 0; i < 24; i++) {
          api.repaint();
          await next();
        }
        let t = await next();
        const durations = [],
          start = api.frames;
        for (let i = 0; i < count; i++) {
          api.repaint();
          const t1 = await next();
          durations.push(t1 - t);
          t = t1;
        }
        api.setPlaying(false);
        durations.sort((a, b) => a - b);
        return {
          samples: count,
          draws: api.frames - start,
          playingScene: !!(api.scene.hooks.frame || api.scene.config.live),
          fps: (1000 * count) / durations.reduce((a, b) => a + b, 0),
          p95ms: durations[Math.ceil(count * 0.95) - 1],
          width: api.gl.drawingBufferWidth,
          height: api.gl.drawingBufferHeight,
        };
      }, frames);
    }
    await page.setViewportSize({ width: 390, height: 844 });
    await shot('narrow', { view: 0, time: 0 });
    if (report.network.length || report.errors.length)
      throw Error('Browser reported an error or a non-embedded request');
    if (digest(fs.readFileSync(file)) !== report.sha256) throw Error('HTML changed during capture');
    report.passes.push('offline-open', 'visible-geometry', 'camera-presets', 'clay', 'resize');
    report.ok = true;
  } catch (e) {
    report.ok = false;
    report.errors.push(e.message);
    throw e;
  } finally {
    await browser.close();
    if (created) output(path.join(dir, 'report.json'), JSON.stringify(report, null, 2) + '\n');
  }
  console.log(
    JSON.stringify(
      {
        ok: report.ok,
        sha256: report.sha256,
        screens: report.screens.length,
        sampledMotion: report.sampledMotion,
        cadence: report.cadence,
      },
      null,
      2
    )
  );
}
main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
