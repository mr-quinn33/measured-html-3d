import { extname } from 'node:path';
import { audit, digest, extract, read } from '../source.mjs';
import { snapshot } from './pose.mjs';
import { views } from './views.mjs';
import { destination, plan, publish } from './files.mjs';
import { raster } from './raster.mjs';
import { masks } from './masks.mjs';
import { surface } from './surface.mjs';
import { lines } from './lines.mjs';
import { sheet, sheetOptions } from './sheet.mjs';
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

export function design(input, turnaround = false) {
  const ext = extname(input).toLowerCase();
  if (!['.js','.html','.htm'].includes(ext)) throw Error('Expected .js or kit HTML');
  const contents = read(input);
  if (ext === '.js') return contents;
  try {
    audit(contents);
  } catch (error) {
    if (turnaround && /\bTHREE\.WebGLRenderer|from\s*['"]three(?:['"\/])|three(?:\.module)?(?:\.min)?\.js/i.test(contents))
      throw Object.assign(Error('Three.js rendering is unavailable to the kit exporter. Keep the original project. ' +
        'A separate reviewed design with --missing-finish threejs captures only the kit base.'), {code:'UNSUPPORTED_RENDERER'});
    throw error;
  }
  return extract(contents);
}

export async function run(command, input, directory, options) {
  if (options.preset !== undefined) {
    if (command !== 'views' || options.preset !== 'turnaround')
      throw Error('Use views --preset turnaround for object turnarounds.');
    const { turnaround } = await import('./turnaround/run.mjs');
    return turnaround(design(input, true), directory, options);
  }
  const special = ['target','input-views','whole','exclude','front','preview','background',
    'authored','critical-top','hero','player','missing-finish'];
  const unexpected = special.find(key => options[key] !== undefined);
  if (unexpected) throw Error('--' + unexpected + ' requires views --preset turnaround.');
  const { size = '800x800', units = 'mm', time = '0', hidden = false, transparent = false } = options;
  if (!/^\d+x\d+$/i.test(size)) throw Error('Expected --size WIDTHxHEIGHT');
  const [width, height] = size.toLowerCase().split('x').map(Number);
  if (!['mm', 'cm', 'm'].includes(units)) throw Error('Expected mm, cm or m');
  if (!time.trim()) throw Error('Expected time in seconds');
  destination(directory);
  const passes = select(command, options.passes);
  const has = role => passes.includes(role);
  if (options.pairs !== undefined && !has('sheet')) throw Error('--pairs requires the sheet pass');
  const browserRequired = has('sheet') || has('beauty') || has('clay');
  const scene = snapshot(design(input), { part: options.part, time: Number(time) });
  const snapshotId = digest(JSON.stringify(scene));
  const cameras = views(scene.bounds, { width, height, ids: options.views?.split(',') });
  const measurements = has('sheet') ? sheetOptions(scene.bounds, {
    units, title: scene.config.title,
    pairs: options.pairs === undefined ? [] : JSON.parse(read(options.pairs)),
  }) : null;
  const pairs = measurements?.pairs ?? [];
  const { draws, config, ...metadata } = scene;
  const losses = [...scene.losses], lossClasses = [...scene.lossClasses];
  function note(kind, message) {
    lossClasses.push(kind);
    losses.push(message);
  }
  if (has('beauty') || has('clay')) note('approximation', 'Display shading and edge coverage depend on the GPU.');
  if (has('lines') || has('sheet')) note('approximation', 'Line work uses mesh contours and creases of at least 30 degrees.');
  if (passes.some(p => maps.includes(p))) note('precision', 'Numeric maps sample pixel centers without blending.');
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
      if (has('lines') || has('sheet')) {
        const data = lines(scene, view, { hidden });
        if (has('lines')) entries.push({ role: 'lines', view: view.id, data });
        if (has('sheet')) svgs.push(data);
      }
      if (!maps.some(has)) continue;
      const samples = raster(scene, view);
      if (categories.some(has)) entries.push(...masks(samples, view).filter(e => has(e.role)));
      if (surfaces.some(has)) entries.push(...surface(samples, view).filter(e => has(e.role)));
    }
    if (has('sheet')) entries.push(...await sheet(page, scene, cameras, svgs, measurements));
    return entries;
  }
  const entries = browserRequired ? await withBrowser(options, render) : await render();
  await publish(directory, manifest, entries);
  return report;
}
