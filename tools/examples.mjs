// Regenerate the public demo files. Refuse to overwrite manual edits.
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { bundle, check, load, read, output, home } from '../skills/build-html-3d/scripts/source.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const src = path.join(home, 'assets', 'examples');
const folder = path.join(root, 'examples');
const list = fs
  .readdirSync(src)
  .filter((k) => k.endsWith('.js'))
  .sort();
fs.mkdirSync(folder, { recursive: true });
const replace = process.argv.slice(2).includes('--replace');
for (const name of list) {
  const source = read(path.join(src, name));
  const scene = load(source);
  const { parts, triangles } = check(scene);
  const html = bundle(source, scene.config.title);
  const file = path.join(folder, name.slice(0, -3) + '.html');
  if (!fs.existsSync(file) || read(file) !== html) output(file, html, replace);
  console.log(path.basename(file), parts, 'parts', triangles, 'triangles');
}
