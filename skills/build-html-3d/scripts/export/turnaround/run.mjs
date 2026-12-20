import { capture, withBrowser } from '../capture.mjs';
import { destination, publish } from '../files.mjs';
import { masks } from '../masks.mjs';
import { raster } from '../raster.mjs';
import { surface } from '../surface.mjs';
import { measureView, summarize } from './measure.mjs';
import { filesFor, handoffFor } from './profile.mjs';
import { describe, planTurnaround } from './request.mjs';
import { renderReview } from './review.mjs';

// Produce each entry from the planned camera and the same frozen draw list.
// Keep the numeric buffers local to a single view, even at the largest size.
async function render(page, scene, m) {
  const { views, companions, settings, lighting:{studio} } = m;
  const has = role => settings.passes.includes(role);
  const measured = { margin:m.frame.margin, background:studio.color, criticalTop:settings.criticalTop };
  const data = new Map(filesFor(m).map(f => [f.view + '/' + f.role, f]));
  function add(view, role, payload) {
    const file = data.get(view + '/' + role);
    if (!file || file.data !== undefined) throw Error('Unexpected or duplicate turnaround output.');
    file.data = payload;
    file.bytes = Buffer.byteLength(payload);
  }
  m.measurements = [];
  for (const view of views) {
    const samples = raster(scene, view);
    const beauty = await capture(page, scene, view, {studio});
    add(view.id, 'beauty', beauty);
    m.measurements.push(await measureView(page, scene, view, samples, beauty, measured));
    if (has('clay')) add(view.id, 'clay', await capture(page, scene, view, {studio,clay:true}));
    if (has('alpha')) add(view.id, 'alpha', await capture(page, scene, view, {studio,transparent:true}));
    if (has('mask')) {
      for (const item of masks(samples, view)) if (has(item.role)) add(view.id, item.role, item.data);
    }
    if (has('normals') || has('depth-preview')) {
      for (const item of surface(samples, view)) if (has(item.role)) add(view.id, item.role, item.data);
    }
  }
  for (const view of companions) add(view.id, 'beauty', await capture(page, scene, view, {studio}));
  // Keep all neutral views in one WebGL session. Switch lighting once, if requested.
  if (has('authored')) {
    for (const view of views) add(view.id, 'authored', await capture(page, scene, view));
  }

  const { coverage, warnings } = summarize(scene, m.measurements, settings);
  m.coverage = coverage;
  m.warnings.push(...warnings);
  const entries = [...data.values()];
  m.handoff = handoffFor(m, entries);
  if (m.handoff) {
    if (!m.handoff.ready) {
      const size = Math.max(49, Math.floor(settings.width / 2));
      m.warnings.push('Inputs must be under 20 MiB each. Affected views: ' +
        m.handoff.oversized.join(', ') + '. Try --size ' + size + 'x' + size + ' and verify again.');
    }
    add(null, 'handoff', JSON.stringify(m.handoff, null, 2) + '\n');
  }
  add(null, 'review', renderReview(m));
  if (entries.some(entry => !entry.bytes)) throw Error('Incomplete turnaround. No files published.');
  return entries;
}

export async function turnaround(source, directory, options) {
  destination(directory);
  const {scene,metadata} = planTurnaround(source, options);
  if (options['dry-run']) return describe(metadata, true);
  const entries = await withBrowser(options, page => render(page, scene, metadata));
  const manifest = await publish(directory, metadata, entries);
  return describe(manifest, false);
}
