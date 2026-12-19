import test from 'node:test';
import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { capture, withBrowser } from '../../../skills/build-html-3d/scripts/export/capture.mjs';
import { snapshot } from '../../../skills/build-html-3d/scripts/export/pose.mjs';
import { views } from '../../../skills/build-html-3d/scripts/export/views.mjs';
import { resource } from '../../../skills/build-html-3d/scripts/source.mjs';

test('unavailable executable reports a remedy', async () => {
  await assert.rejects(withBrowser({ browser: 'missing-browser-test.exe' }, () => {}), /--browser/);
});

test('registered offline fan, exact dimensions and compositing', async () => {
  const fan = snapshot(resource('assets/examples/fan.js'));
  const original = fan.parts.map(p => [...p.world]);
  const outputs = process.env.CAPTURE_EVIDENCE;
  await withBrowser({}, async page => {
    let requests = 0;
    page.on('request', () => requests++);
    const shots = [
      ...views(fan.bounds, { width: 640, height: 480 }),
      ...views(fan.bounds, { width: 240, height: 520, ids: ['back'] }),
    ];
    const frames = new Map();
    for (const transparent of [false, true]) {
      for (const v of shots) {
        for (const clay of [false, true]) {
          const png = await capture(page, fan, v, { clay, transparent });
          const key = [v.id, clay ? 'clay' : 'beauty', transparent ? 'alpha' : 'solid'].join('-');
          if (outputs) writeFileSync(join(outputs, key + '.png'), png, { flag: 'wx' });
          assert.equal(png.readUInt32BE(16), v.width);
          assert.equal(png.readUInt32BE(20), v.height);
          frames.set(key, png.toString('base64'));
        }
      }
    }
    for (const { id } of shots) {
      const result = await page.evaluate(async ({ images, sky, horizon }) => {
        const data = await Promise.all(images.map(async b64 => {
          const img = new Image();
          img.src = 'data:image/png;base64,' + b64;
          await img.decode();
          const c = document.createElement('canvas');
          c.width = img.width;
          c.height = img.height;
          const ctx = c.getContext('2d');
          ctx.drawImage(img, 0, 0);
          return { w: c.width, h: c.height, rgba: ctx.getImageData(0, 0, c.width, c.height).data };
        }));
        const [{ w, h, rgba: solid }, { rgba: alpha }, { rgba: clay }] = data;
        const rgb = x => x.slice(1).match(/../g).map(v => parseInt(v, 16));
        const hi = rgb(sky), lo = rgb(horizon);
        let covered = 0, mismatch = 0, error = 0, diff = 0;
        for (let i = 0; i < w * h; i++) {
          const offset = i * 4, a = alpha[offset + 3] / 255;
          if (a > 0) covered++;
          if (clay[offset + 3] !== alpha[offset + 3] || solid[offset + 3] !== 255) mismatch++;
          const x = (i % w + 0.5) / w, y = 1 - (Math.floor(i / w) + 0.5) / h;
          const t = y * y * (3 - 2 * y);
          for (let j = 0; j < 3; j++) {
            const paper = (lo[j] + (hi[j] - lo[j]) * t) * (1 - 0.15 * ((x - 0.5)**2 + (y - 0.5)**2));
            const k = offset + j;
            error = Math.max(error, Math.abs(solid[k] - (alpha[k] * a + paper * (1 - a))));
            if (clay[k] !== alpha[k]) diff++;
          }
        }
        return { covered, mismatch, error, diff };
      }, {
        images: ['beauty-solid', 'beauty-alpha', 'clay-alpha'].map(k => frames.get(id + '-' + k)),
        sky: fan.config.sky, horizon: fan.config.horizon,
      });
      console.log(id, result);
      assert.ok(result.covered > 100 && result.diff > 100);
      assert.equal(result.mismatch, 0);
      assert.ok(result.error < 3);
    }
    assert.equal(await page.locator('body *').count(), 0);
    assert.equal(requests, 0);
    console.log(page.context().browser().version(), await page.evaluate(() => {
      const { gl } = window.fixedFrame;
      const info = gl.getExtension('WEBGL_debug_renderer_info');
      return info && gl.getParameter(info.UNMASKED_RENDERER_WEBGL);
    }));
  });
  assert.deepEqual(fan.parts.map(p => p.world), original);
});
