// Read-only checks on a trusted Git checkout, run from its root.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { posix as path } from 'node:path';
import { bundle, check, load, resource } from '../skills/build-html-3d/scripts/source.mjs';

const files = new Set(execFileSync('git', ['ls-files', '-z'], { encoding: 'utf8' }).split('\0').filter(Boolean));
const folders = new Set();
for (const file of files) {
  for (let p = path.dirname(file); p !== '.'; p = path.dirname(p)) folders.add(p);
}

const read = file => readFileSync(file, 'utf8');
const markdown = text => text.replace(/^\x60\x60\x60[^\n]*\n[\s\S]*?^\x60\x60\x60\s*$/gm, '');
function anchors(file) {
  const ids = new Set();
  for (const [, title] of markdown(read(file)).matchAll(/^#{1,6} +(.+)$/gm)) {
    const slug = title.trim().toLowerCase().replace(/[^\p{L}\p{N}\p{M} _-]/gu, '').replaceAll(' ', '-');
    let id = slug;
    for (let n = 1; ids.has(id); n++) id = slug + '-' + n;
    ids.add(id);
  }
  return ids;
}

// Project docs use inline Markdown links and ATX headings. Never fetch external URLs.
function links(file, text) {
  for (const [, url] of markdown(text).matchAll(/\]\(\s*<?([^>\s)]*)>?(?:\s+"[^"]*")?\s*\)/g)) {
    if (/^https?:\/\//i.test(url)) continue;
    const [name, fragment] = url.split('#');
    const dest = name ? path.normalize(path.join(path.dirname(file), decodeURIComponent(name))).replace(/\/$/, '') : file;
    if (!url || name.startsWith('/') || (!files.has(dest) && !folders.has(dest)) || !existsSync(dest)) {
      throw Error('Broken link in ' + file);
    }
    if (fragment && dest.endsWith('.md') && !anchors(dest).has(decodeURIComponent(fragment))) {
      throw Error('Broken anchor in ' + file);
    }
  }
}

function compare(name, src, html) {
  const scene = load(src);
  check(scene);
  if (bundle(src, scene.config.title) !== html) throw Error('Stale HTML for ' + name);
}

if (process.argv.includes('--self-test')) {
  assert.throws(() => links('README.md', '[lost](../missing.md)'), /Broken link/);
  assert.throws(() => links('README.md', '[lost](#nonexistent-section)'), /Broken anchor/);
  const src = resource('assets/examples/starter.js');
  assert.throws(() => compare('starter', src, read('examples/starter.html') + ' '), /Stale HTML/);
  assert.throws(() => compare('bad', "s.box('bad', [0,0,0], [1,-1,1], {});", ''), /Dimension must be positive/);
  console.log('Rejected broken link, missing anchor, stale HTML and invalid geometry');
} else {
  for (const file of files) if (file.endsWith('.md')) links(file, read(file));
  for (const name of ['starter', 'fan', 'headland', 'orrery', 'relay', 'signal']) {
    compare(name, resource('assets/examples/' + name + '.js'), read('examples/' + name + '.html'));
  }
  console.log('Checked inline Markdown links and six regenerated demos');
}
