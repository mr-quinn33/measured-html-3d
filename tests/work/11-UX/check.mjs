import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { bundle, resource, load, audit } from '../../../skills/build-html-3d/scripts/source.mjs';

const { chromium } = createRequire(import.meta.url)(process.env.HTML3D_PLAYWRIGHT || 'playwright-core');
const browser = await chromium.launch(process.env.CHROME_PATH ?
  { executablePath: process.env.CHROME_PATH } : { channel: 'chrome' });
try {
  const page = await browser.newPage({
    offline: true, reducedMotion: 'reduce', hasTouch: true, viewport: { width: 320, height: 568 },
  });
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.setDefaultTimeout(6000);
  const key = k => page.keyboard.press(k);
  const focus = () => page.evaluate(() => document.activeElement.id);
  const lens = () => page.evaluate(() => html3d.lens);
  const cdp = await page.context().newCDPSession(page);
  for (const file of ['fan', 'relay', 'starter', 'signal', 'headland', 'orrery']) {
    const source = resource('assets/examples/' + file + '.js');
    const html = bundle(source, load(source).config.title);
    audit(html);
    await page.goto('about:blank');
    await page.setContent(html);
    await page.waitForFunction(() => window.html3d?.ready);
    assert.equal(await page.evaluate(() => html3d.playing), false);
    assert.equal(await page.locator('#tools').evaluate(el => el.scrollWidth <= el.clientWidth), true);
    await key('Tab');
    assert.equal(await focus(), 'space');
    const start = await lens();
    await key('p');
    assert.equal(await focus(), 'parts');
    await key('ArrowDown');
    const id = await page.locator('#parts').inputValue();
    await key('Tab');
    await key('Enter');
    assert.equal(await focus(), 'solo');
    const selected = (await cdp.send('Accessibility.getFullAXTree')).nodes.find(n =>
      n.name?.value === 'Isolate' && n.role.value === 'button');
    const partName = await page.locator('#name').textContent();
    assert.ok(selected?.description?.value.includes(partName));
    assert.ok(await page.locator('#announcement').textContent());
    assert.equal(await page.evaluate(() => html3d.selection), id);
    await key('Enter');
    assert.equal(await page.evaluate(() => html3d.scene.isolated), id);
    await key('Shift+ArrowLeft');
    await key('Escape');
    await key('Escape');
    assert.equal(await focus(), 'explore');
    await key('ArrowUp');
    assert.notEqual((await lens()).pitch, start.pitch);
    await key('0');
    assert.deepEqual(await lens(), start);
    await key('?');
    await key('Escape');
    assert.equal(await focus(), 'explore');
    await page.setViewportSize({ width: 800, height: 540 });
    assert.equal(await page.locator('#description').isVisible(), false);
    await key('?');
    assert.equal(await page.locator('#guideDescription').textContent(),
      await page.locator('#description').textContent());
    await key('Escape');
    await page.setViewportSize({ width: 320, height: 568 });
    await page.locator('#explore').tap();
    const tree = (await cdp.send('Accessibility.getFullAXTree')).nodes;
    assert.ok(tree.some(n => n.name?.value === 'Visible parts' && n.role.value === 'combobox'));
    assert.ok(tree.some(n => n.name?.value === 'Orbit Left' && n.role.value === 'button'));
    await page.getByRole('button', { name: 'Orbit Left' }).tap();
    assert.notEqual((await lens()).yaw, start.yaw);
    await page.getByRole('button', { name: 'Pan Right' }).tap();
    assert.notDeepEqual((await lens()).target, start.target);
    await page.getByRole('button', { name: 'Zoom In' }).tap();
    const next = await lens();
    assert.ok((next.span ?? next.distance) < (start.span ?? start.distance));
    await page.getByRole('button', { name: 'Close explorer' }).tap();
    await page.locator('#reset').tap();
    assert.deepEqual(await lens(), start);
    await cdp.send('Emulation.setPageScaleFactor', { pageScaleFactor: 2 });
    assert.equal(await page.evaluate(() => visualViewport.scale), 2);
    await key('p');
    assert.equal(await focus(), 'parts');
    await key('Escape');
    await cdp.send('Emulation.setPageScaleFactor', { pageScaleFactor: 1 });
    if (file === 'starter') {
      await page.emulateMedia({ reducedMotion: 'no-preference' });
      await page.evaluate(() => html3d.setPlaying(true));
      assert.equal(await page.evaluate(() => html3d.playing), true);
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await page.waitForFunction(() => !html3d.playing);
    }
    console.log(file, id, 'passed');
  }
  assert.deepEqual(errors, []);
  const fallback = await browser.newPage({ offline: true });
  await fallback.evaluate(() => { HTMLCanvasElement.prototype.getContext = () => null; });
  await fallback.setContent(bundle(resource('assets/examples/starter.js'), 'Datum'));
  assert.match(await fallback.locator('#notice').innerText(), /WebGL 2 browser/);
  console.log('Accessibility checks passed', browser.version());
} finally {
  await browser.close();
}
