import { lstatSync } from 'node:fs';
import { extname, resolve } from 'node:path';
import { audit, digest, extract, read } from '../source.mjs';
import { snapshot } from './pose.mjs';
import { views } from './views.mjs';
import { plan, publish } from './files.mjs';
import { raster } from './raster.mjs';
import { masks } from './masks.mjs';
import { surface } from './surface.mjs';
import { lines } from './lines.mjs';
import { sheet } from './sheet.mjs';
import { capture, withBrowser } from './capture.mjs';

const drawings = ['beauty', 'clay', 'lines', 'sheet'];
const categories = ['mask', 'part', 'material'];
const surfaces = ['depth', 'depth-preview', 'normals'];
const maps = [...categories, ...surfaces];
const all = [...drawings, ...maps];

function select(command, option) {
  const names = option === undefined ? (command === 'views' ? drawings : maps)
    : option === 'all' ? all : option.split(',');
  const chosen = new Set(names);
  if (chosen.size !== names.length || names.some(name => !all.includes(name)))
    throw Error('Unknown or duplicate pass. Choose all or a list from ' + all.join(','));
  if (chosen.has('depth')) chosen.add('depth-preview');
  if (surfaces.some(name => chosen.has(name))) chosen.add('mask');
  return all.filter(name => chosen.has(name));
}

function design(input) {
  const ext = extname(input).toLowerCase();
  if (ext === '.js') return read(input);
  if (ext !== '.html' && ext !== '.htm') throw Error('Expected .js or kit HTML');
  const html = read(input);
  audit(html);
  return extract(html);
}

function dimensions(file, bounds) {
  if (file === undefined) return [];
  const pairs = JSON.parse(read(file));
  if (!Array.isArray(pairs) || pairs.length > 6) throw Error('Expected up to six point pairs');
  return pairs.map(({ a, b, label }) => {
    if (typeof label !== 'string' || !label.trim() || [...label].length > 28 ||
        /[\x00-\x1f\ufffe\uffff]/u.test(label)) throw Error('Invalid point pair label');
    for (const p of [a, b]) {
      if (!Array.isArray(p) || p.length !== 3 ||
          !p.every((x, i) => Number.isFinite(x) && x >= bounds.min[i]-1e-6 && x <= bounds.max[i]+1e-6))
        throw Error('Expected XYZ points inside the scene bounds');
    }
    return { a, b, label };
  });
}

export async function run(command, input, directory, options) {
  const { size = '800x800', units = 'mm', time = '0', hidden = false, transparent = false } = options;
  if (!/^\d+x\d+$/i.test(size)) throw Error('Expected --size WIDTHxHEIGHT');
  const [width, height] = size.toLowerCase().split('x').map(Number);
  if (!['mm', 'cm', 'm'].includes(units)) throw Error('Expected mm, cm or m');
  if (!time.trim()) throw Error('Expected time in seconds');
  if (!directory.trim() || lstatSync(resolve(directory), { throwIfNoEntry: false }))
    throw Error('Output already exists or is empty. Choose a new directory.');
  const passes = select(command, options.passes);
  const has = role => passes.includes(role);
  if (options.pairs !== undefined && !has('sheet')) throw Error('--pairs requires the sheet pass');
  const browserRequired = has('sheet') || has('beauty') || has('clay');
  const scene = snapshot(design(input), { part: options.part, time: Number(time) });
  const snapshotId = digest(JSON.stringify(scene));
  const cameras = views(scene.bounds, { width, height, ids: options.views?.split(',') });
  const pairs = dimensions(options.pairs, scene.bounds);
  const { draws, config, ...metadata } = scene;
  const losses = [...scene.losses];
  if (has('beauty') || has('clay')) losses.push('Display shading and edge coverage depend on the GPU.');
  if (has('lines') || has('sheet')) losses.push('Line visibility uses sampled depth.');
  if (passes.some(p => maps.includes(p))) losses.push('Numeric maps sample pixel centers without blending.');
  const lossClasses = losses.map(message => {
    if (/^(Replay|Motion|Interactions)/.test(message)) return 'omission';
    if (message.startsWith('Display')) return 'approximation';
    return 'precision';
  });
  if (options.strict && lossClasses.includes('omission'))
    throw Error('Strict export rejected omissions. ' + losses.filter((_, i) => lossClasses[i] === 'omission').join(' '));
  const settings = { units, width, height, passes, hidden, transparent, pairs };
  const manifest = { version: 1, snapshotId, ...metadata, views: cameras, settings, losses, lossClasses };
  const files = cameras.flatMap(v => passes.filter(p => p !== 'sheet').map(p => plan(p, v.id)));
  if (has('sheet')) files.push('sheet.svg', 'sheet.png');
  files.push('manifest.json');
  const dryRun = !!options['dry-run'];
  const report = { ok: true, dryRun, snapshotId, passes, views: cameras.map(v => v.id),
    files, losses, lossClasses, browserRequired };
  if (dryRun) return report;

  async function render(page) {
    const entries = [], svgs = [];
    for (const view of cameras) {
      for (const role of ['beauty', 'clay'].filter(has)) {
        const data = await capture(page, scene, view, { clay: role === 'clay', transparent });
        entries.push({ role, view: view.id, data });
      }
      if (!has('lines') && !has('sheet') && !maps.some(has)) continue;
      const samples = raster(scene, view);
      if (has('lines') || has('sheet')) {
        const data = lines(scene, view, samples, { hidden });
        if (has('lines')) entries.push({ role: 'lines', view: view.id, data });
        if (has('sheet')) svgs.push(data);
      }
      if (categories.some(has)) entries.push(...masks(samples, view).filter(e => has(e.role)));
      if (surfaces.some(has)) entries.push(...surface(samples, view).filter(e => has(e.role)));
    }
    if (has('sheet')) entries.push(...await sheet(page, scene, cameras, svgs,
      { units, pairs, title: config.title }));
    return entries;
  }
  const entries = browserRequired ? await withBrowser(options, render) : await render();
  await publish(directory, manifest, entries);
  return report;
}
