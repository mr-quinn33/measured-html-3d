// Inspect the locally generated comparison page from a reviewed example.
import assert from 'node:assert/strict';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { launch } from '../../../skills/build-html-3d/scripts/doctor.mjs';
import { bundle } from '../../../skills/build-html-3d/scripts/source.mjs';
import { evaluateScene } from '../../../skills/build-html-3d/scripts/handoff.mjs';
import { source, landmarks } from './fixture.mjs';

const [, , directory, out] = process.argv;
assert(directory && out, 'Supply a trusted example directory and a new screenshot directory');
mkdirSync(out);
const url = pathToFileURL(join(directory,'index.html')).href;
const base = pathToFileURL(join(out,'base.html'));
writeFileSync(base, bundle(source, evaluateScene(source).asset.name), { flag: 'wx' });
const browser = await launch();
try {
  const page = await browser.newPage({
    offline: true, serviceWorkers: 'block', hasTouch: true, reducedMotion: 'reduce',
    viewport: { width: 1440, height: 960 },
  });
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('request', r => {
    if (![url, base.href].includes(r.url()) && !r.url().startsWith('data:')) errors.push('Request');
  });
  await page.goto(url);
  assert.equal(await page.locator('figure:visible').count(), 4);
  assert(await page.evaluate(() => [...document.images].every(img =>
    img.complete && img.naturalWidth === 960 && img.naturalHeight === 640 && img.alt)));
  async function capture(name) {
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    await page.screenshot({ path: join(out, name + '.png'), fullPage: true });
  }
  await capture('desktop');
  await page.keyboard.press('Tab');
  assert.equal(await page.evaluate(() => document.activeElement.id), 'both');
  await page.keyboard.press('ArrowRight');
  assert.equal(await page.locator('figure.pose0:visible').count(), 2);
  assert.equal(await page.locator('figure.pose1:visible').count(), 0);
  await page.setViewportSize({ width: 360, height: 800 });
  await page.locator('[for=late]').tap();
  assert.equal(await page.locator('figure.pose1:visible').count(), 2);
  assert.equal(await page.locator('figure.pose0:visible').count(), 0);
  await page.locator('summary').tap();
  await capture('phone');
  await page.locator('#oblique-1').tap();
  assert.equal(await page.locator('a.close:visible').count(), 1);
  await page.locator('a.close:visible').tap();
  await page.locator('[for=both]').tap();
  assert.equal(await page.locator('figure:visible').count(), 4);

  // Test the trusted source viewer separately from the finished comparison.
  // Wait for the scheduled redraw before inspecting derived visibility.
  await page.goto(base.href);
  await page.waitForFunction(() => window.html3d?.ready);
  const toggle = page.getByRole('button', { name: '15° marks' });
  const draws = () => page.evaluate(() => html3d.scene.draws.filter(n => n.shown).length);
  assert.equal(await draws(), 9);
  await toggle.tap();
  await page.waitForFunction(() => html3d.scene.node('tick-0').shown);
  assert.equal(await draws(), 16);
  for (const [width,height] of [[1280,820],[390,844],[844,390]]) {
    await page.setViewportSize({ width, height });
    for (const view of ['fixed','oblique']) {
      await page.locator('[data-view="' + view + '"]').click();
      for (const t of [0,0.5,1,0]) {
        const { point, clearance } = await page.evaluate(time => {
          html3d.setTime(time);
          html3d.render();
          const { scene, camera } = html3d;
          const top = Math.min(...['actions','cameras'].map(id =>
            document.getElementById(id).getBoundingClientRect().top));
          const bottom = Math.max(...scene.node('foot').mesh.vertices.map(v =>
            camera.project(scene.point('foot',v))[1]));
          return { point: scene.point('blade',[14,0,0]), clearance: top - bottom };
        }, t);
        const expected = landmarks(t).find(m => m.id === 'blade').world;
        assert(Math.hypot(...point.map((v,i) => v - expected[i])) < 1e-7);
        assert(clearance > 0, view + ' ' + width + ' base under controls by ' + -clearance + ' px');
        if (t === 1) await capture('base-' + width + '-' + view);
      }
    }
  }
  await toggle.tap();
  await page.waitForFunction(() => !html3d.scene.node('tick-0').shown);
  assert.equal(await draws(), 9);
  assert.deepEqual(errors, []);
  console.log(browser.version(), 'offline comparison, projection images, keyboard, touch and resize passed');
} finally {
  await browser.close();
}
