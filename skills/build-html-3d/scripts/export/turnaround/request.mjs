import { digest } from '../../source.mjs';
import { planFrame, stableId } from './plan.mjs';
import { filesFor, handoffFor, inputSlots, passesFor } from './profile.mjs';
import { studio } from './studio.mjs';

function issue(message, code = 'TURNAROUND_REQUEST') {
  return Object.assign(Error(message), { code });
}

function authoredLighting(config) {
  const keys = ['sky','horizon','sun','light','ambient','intensity','exposure','shadows',
    'shadowRadius','shadowCenter'];
  return Object.fromEntries(keys.filter(k => config[k] != null).map(k => [k,config[k]]));
}

// A single evaluation supplies the registration, all draw calls and every optional pass.
export function planTurnaround(source, options = {}) {
  const { units = 'mm', target = null, background = 'gray', authored = false,
    transparent = false, 'critical-top':criticalTop = null } = options;
  if (!['mm','cm','m'].includes(units)) throw issue('Use mm, cm or m for display units.');
  if (options.hidden || options.pairs !== undefined)
    throw issue('Use ordinary views for hidden lines or dimension sheets.');
  const passes = passesFor(options);
  const lighting = studio(background);
  const three = /\bTHREE\s*\.\s*(?:WebGLRenderer|Scene)|\bfrom\s*['"]three(?:['"\/])/.test(source);
  const missingFinish = options['missing-finish'] ?? (three ? 'threejs' : null);
  if (missingFinish !== null && missingFinish !== 'threejs')
    throw issue('Use --missing-finish threejs to identify an unavailable Three.js finish.');
  const { scene, frame, views, companions, selection, translucent } = (() => {
    try { return planFrame(source, options); }
    catch (error) {
      if (three && !error.code)
        throw issue('The Three.js layer cannot run here. Supply a reviewed kit design. ' +
          'Base-only capture omits the custom renderer and its effects.', 'UNSUPPORTED_RENDERER');
      throw error;
    }
  })();
  if (criticalTop !== null && criticalTop !== 'unknown' &&
      (!stableId(criticalTop) || !scene.parts.some(p => p.name === criticalTop)))
    throw issue('Use --critical-top with a visible selected part ID, or unknown for unsegmented relief.');
  const inputViews = inputSlots(views.map(v => v.id), target, options['input-views']);
  const settings = { width:views[0].width, height:views[0].height, units, passes, background,
    transparent, authored, target, inputViews, criticalTop };
  const { draws, config, ...snapshot } = scene;
  const losses = [...scene.losses], lossClasses = [...scene.lossClasses], warnings = [];
  function note(reason, text) {
    losses.push(text);
    lossClasses.push(reason);
  }
  note('approximation', 'Shading and antialiasing depend on the GPU. Beauty images are display color only.');
  note('precision', 'Numeric samples use pixel centers. Color silhouettes can include partial edge coverage.');
  if (missingFinish) {
    const text = 'Base only. The source Three.js finishing layer is unavailable. ' +
      'Its custom materials, overlays and post-processing are absent from these WebGL 2 captures.';
    note('omission', text);
    warnings.push(text);
  }
  if (translucent) {
    const text = 'Translucent paint is unsupported by the opaque kit renderer. ' +
      'Only background coverage can carry alpha. Compare clay and inspect the original material.';
    warnings.push(text);
    note('omission', text);
  }
  if (/\b(?:Math\.random|Date\.now|performance\.now)\s*\(/.test(source))
    warnings.push('Possible nondeterministic input. Verify the snapshot ID on replay. Prefer s.seed and absolute time.');
  if (options.strict && lossClasses.includes('omission'))
    throw issue('Strict export rejected omissions. ' +
      losses.filter((_, i) => lossClasses[i] === 'omission').join(' '), 'STRICT_EXPORT');

  const metadata = {
    version:2, preset:'turnaround', sourceId:digest(source), snapshotId:digest(JSON.stringify(scene)),
    ...snapshot, frame, selection, views, companions, settings,
    lighting:{ studio:lighting, authored:authored ? authoredLighting(config) : null },
    renderer:{ name:'WebGL 2', missingFinish }, losses, lossClasses, warnings,
  };
  metadata.handoff = handoffFor(metadata);
  return { scene, metadata };
}

export function describe(m, dryRun) {
  return {
    ok:true, dryRun, preset:m.preset, version:m.version, sourceId:m.sourceId, snapshotId:m.snapshotId,
    ...(m.packageId && {packageId:m.packageId}), pose:m.pose, selection:m.selection,
    metresPerUnit:m.metresPerUnit, bounds:m.bounds, frame:m.frame,
    views:m.views.map(v=>v.id), cameras:m.views, companions:m.companions, settings:m.settings,
    passes:m.settings.passes, lighting:m.lighting, renderer:m.renderer, browserRequired:true,
    files:[...filesFor(m).map(f=>f.path),'manifest.json'],
    losses:m.losses, lossClasses:m.lossClasses, warnings:m.warnings,
    measurements:m.measurements ?? [], coverage:m.coverage ?? null, handoff:m.handoff,
  };
}
