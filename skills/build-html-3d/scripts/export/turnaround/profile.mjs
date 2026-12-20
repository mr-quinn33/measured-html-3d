// The slot order belongs to the target. It never depends on directory or argument order.
export const sides = Object.freeze(['front', 'left', 'back', 'right']);
export const directions = Object.freeze([...sides, 'top', 'bottom']);
export const inputLimit = 20 * 1024 * 1024;
const standard = ['beauty', 'clay', 'mask'];
const numeric = ['part', 'material', 'depth', 'depth-preview', 'normals'];
const registered = [...standard, ...numeric];
const roles = [...registered, 'authored', 'alpha'];

function requireValue(ok, message) {
  if (!ok) throw Object.assign(Error(message), { code: 'TURNAROUND_PROFILE' });
}

function subset(ids, allowed, message) {
  requireValue(Array.isArray(ids) && ids.length > 0 && new Set(ids).size === ids.length &&
    ids.every(id => allowed.includes(id)), message);
  return allowed.filter(id => ids.includes(id));
}

export function passesFor({ passes, authored = false, transparent = false } = {}) {
  const requested = passes === undefined ? standard : passes === 'all' ? registered : passes.split(',');
  const selected = new Set(subset(requested, registered,
    'Choose distinct turnaround passes from ' + registered.join(',') + ' or all.'));
  requireValue(selected.has('beauty'), 'Turnaround needs beauty. For numeric passes alone use maps.');
  if (selected.has('depth')) selected.add('depth-preview');
  if (numeric.some(role => selected.has(role))) selected.add('mask');
  if (authored) selected.add('authored');
  if (transparent) selected.add('alpha');
  return roles.filter(role => selected.has(role));
}

export function inputSlots(ids, target, requested) {
  const present = subset(ids, directions, 'Invalid or duplicate turnaround view.');
  if (target == null) {
    requireValue(requested === undefined, '--input-views requires --target tripo-h35.');
    return [];
  }
  requireValue(target === 'tripo-h35', 'Unknown target. Use tripo-h35 or omit --target for inspection.');
  const slots = requested === undefined ? present.filter(id => sides.includes(id)) :
    subset(requested.split(','), sides, 'Only front, left, back and right are valid input slots. Use each once.');
  requireValue(slots[0] === 'front' && slots.length >= 2 && slots.every(id => present.includes(id)),
    'Include front and at least one additional captured side for tripo-h35.');
  return slots;
}

export function filesFor({ views, settings, companions }) {
  const ids = views.map(v => v.id);
  subset(ids, directions, 'Invalid or duplicate turnaround view.');
  const passes = subset(settings.passes, roles, 'Invalid or duplicate turnaround pass.');
  requireValue(passes.includes('beauty'), 'Missing beauty pass.');
  const files = ids.flatMap(view => passes.map(role => ({
    role, view, path: view + '-' + role + (role === 'depth' ? '.f32' : '.png'),
  })));
  if (companions.length) {
    const extra = subset(companions.map(c => c.id), ['hero', 'player'], 'Invalid companion camera.');
    for (const view of extra) files.push({ role: 'beauty', view, path: view + '-beauty.png' });
  }
  if (settings.target != null) {
    requireValue(settings.target === 'tripo-h35', 'Unsupported file target.');
    files.push({ role: 'handoff', view: null, path: 'tripo-h35.json' });
  }
  files.push({ role: 'review', view: null, path: 'review.html' });
  return files;
}

// A dry run reports planned paths only. Published mappings must have matching file records.
export function handoffFor({ views, settings }, files = null) {
  const ids = views.map(v => v.id);
  const { target, inputViews } = settings;
  requireValue(Array.isArray(inputViews) && inputViews.every(v => sides.includes(v)), 'Invalid slot list.');
  const slots = inputSlots(ids, target, inputViews.length ? inputViews.join(',') : undefined);
  requireValue(slots.length === inputViews.length && slots.every((id,i) => inputViews[i] === id),
    'Input slots must follow canonical order.');
  if (target == null) return null;
  const inputs = {}, oversized = [];
  for (const view of slots) {
    const path = view + '-beauty.png';
    if (files !== null) {
      const matches = files.filter(f => f.view === view && f.role === 'beauty');
      requireValue(matches.length === 1 && matches[0].path === path,
        'A required input is missing or does not match its view and beauty pass: ' + view);
      const {bytes} = matches[0];
      requireValue(Number.isSafeInteger(bytes) && bytes > 0, 'Invalid input size.');
      if (bytes >= inputLimit) oversized.push(view);
    }
    inputs[view] = path;
  }
  return { target, inputs, order: slots, projection: 'orthographic', inputPass: 'beauty',
    inspectionOnlyViews: ids.filter(id => !slots.includes(id)),
    limitBytesExclusive: inputLimit, oversized, ready: files === null ? null : oversized.length === 0 };
}
