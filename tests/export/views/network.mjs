// Instrument the real driver inside the CLI subprocess. Never log URLs.
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
const { chromium } = createRequire(import.meta.url)(process.env.HTML3D_PLAYWRIGHT || 'playwright-core');
const launch = chromium.launch.bind(chromium);
chromium.launch = async options => {
  assert.equal(options.headless, true);
  const browser = await launch(options);
  const open = browser.newPage.bind(browser);
  browser.newPage = async settings => {
    assert.equal(settings.offline, true);
    const page = await open(settings);
    let count = 0;
    page.on('request', request => {
      if (!request.url().startsWith('data:')) count++;
    });
    page.on('close', () => console.error('External requests:', count));
    return page;
  };
  return browser;
};
