// Readback is data-only. Derive every public path and camera from the same
// policy as the planner. Never open the review page or run a design to verify.
import { isDeepStrictEqual } from 'node:util';
import { digest, tools } from '../../source.mjs';
import { axesFor, heroView, registeredViews, stableId } from './plan.mjs';
import { filesFor, handoffFor, passesFor, sides } from './profile.mjs';
import { studio } from './studio.mjs';

const { M } = tools;
const vec = (a,n = 3) => Array.isArray(a) && a.length === n && a.every(Number.isFinite);
const near = (a,b) => Number.isFinite(a) && Number.isFinite(b) &&
  Math.abs(a-b) <= 1e-10 + 16 * Number.EPSILON * Math.max(Math.abs(a), Math.abs(b));
const matches = (a,b) => vec(a,b.length) && a.every((v,i) => near(v,b[i]));
const hash = s => typeof s === 'string' && /^[0-9a-f]{64}$/.test(s);
const color = s => typeof s === 'string' && /^#[0-9a-f]{6}$/i.test(s);
const positive = n => Number.isSafeInteger(n) && n > 0;

function check(valid, reason) {
  if (!valid) throw Object.assign(Error('Export package: ' + reason), {code:'TURNAROUND_PACKAGE'});
}

function checked(fn) {
  try {
    return fn();
  } catch (error) {
    if (error.code === 'TURNAROUND_PACKAGE') throw error;
    check(false, error instanceof TypeError ? 'malformed turnaround metadata' :
      error.message.replace(/^Export package: /, ''));
  }
}

// Bind the ordered manifest fields (including per-file digests) to the snapshot.
// This detects accidental changes. A hash supplied by the same file cannot prove origin.
export function packageId({ packageId: unused, ...metadata }) {
  return digest(JSON.stringify(metadata));
}

export function routesFor(m) {
  check(m.preset === 'turnaround', 'unsupported version 2 preset');
  const expected = checked(() => filesFor(m));
  return (role, view, path) => {
    const record = expected.find(f => f.role === role && f.view === view);
    check(record && (path === undefined || path === record.path), 'invalid turnaround role, view or path');
    return record.path;
  };
}

function cameras({ frame, views, companions, settings, bounds }, selected) {
  const size = settings.width;
  check(positive(size) && size > 48 && size <= 4096 && size === settings.height &&
    frame.margin === Math.max(24, Math.ceil(.06 * size)), 'invalid square dimensions or reserved margin');
  const { min, max } = frame.bounds;
  check(vec(frame.center) && vec(min) && vec(max) && min.every((v,i) => v === -max[i] && v <= 0),
    'invalid centered frame bounds');
  const basis = axesFor(frame.front, selected?.world);
  const transpose = [0,1,2].map(i => basis.map(axis => axis[i]));
  check(matches(frame.worldFromFrame, M.axes(...basis, frame.center)) &&
    matches(frame.frameFromWorld, M.axes(...transpose, basis.map(axis => -M.dot(axis,frame.center)))),
    'frame transform or inverse disagrees with semantic front');
  for (let i = 0; i < 3; i++) {
    const extent = transpose[i].reduce((sum,v,k) => sum + Math.abs(v)*max[k], 0);
    const lo = frame.center[i]-extent, hi = frame.center[i]+extent;
    check((bounds.min[i] >= lo || near(bounds.min[i],lo)) &&
      (bounds.max[i] <= hi || near(bounds.max[i],hi)), 'world bounds exceed frame');
  }
  const expected = registeredViews(frame, views.map(v=>v.id), size);
  const axes = ['origin','right','up','forward'];
  views.forEach((v,i) => {
    const ref = expected[i];
    check(v.id === ref.id && v.projection === 'orthographic' && v.width === size && v.height === size &&
      v.ppu > 0 && v.ppu === views[0].ppu && v.near > 0 && v.far > v.near &&
      ['ppu','near','far'].every(k=>near(v[k],ref[k])) &&
      axes.every(k=>matches(v[k],ref[k])), 'registration mismatch at ' + ref.id);
  });
  for (const v of companions) {
    check(v.projection === 'perspective' && positive(v.width) && positive(v.height) &&
      Math.max(v.width,v.height) === size && axes.every(k=>vec(v[k])) &&
      [v.sx,v.sy,v.near,v.far].every(n=>Number.isFinite(n) && n>0) && v.far>v.near &&
      near(v.sx/v.sy,v.width/v.height) && near(M.dot(v.right,v.right),1) &&
      near(M.dot(v.up,v.up),1) && near(M.dot(v.right,v.up),0) &&
      matches(M.cross(v.up,v.right),v.forward), 'invalid perspective companion');
    if (v.id === 'hero') {
      const ref = heroView(frame,size);
      check(axes.every(k=>matches(v[k],ref[k])) && ['sx','sy','near','far'].every(k=>near(v[k],ref[k])),
        'hero camera disagrees with frame');
    } else check(v.id === 'player' && stableId(v.viewId), 'invalid player view');
  }
}

function checkSettings(m) {
  const { settings:s, lighting, renderer, selection, parts, pose } = m;
  check(hash(m.sourceId) && hash(m.snapshotId), 'invalid source or snapshot ID');
  check(Array.isArray(m.lossClasses) && Array.isArray(m.warnings) &&
    m.warnings.every(w=>typeof w==='string') && renderer.name === 'WebGL 2' &&
    [null,'threejs'].includes(renderer.missingFinish), 'invalid renderer or diagnostics');
  const names = new Set(parts.map(p=>p.name));
  const roots = parts.filter(p=>p.parent===null);
  const selected = pose.part === null ? (roots.length === 1 ? roots[0] : null) :
    parts.find(p=>p.name===pose.part);
  check(parts.every(p=>stableId(p.name)) && typeof selection.whole === 'boolean' &&
    (selection.whole ? pose.part === null : roots.length === 1) &&
    (selection.whole || pose.part !== null || parts.filter(p=>p.material !== null).length === 1) &&
    Array.isArray(selection.exclude) && selection.exclude.every(id=>stableId(id) && !names.has(id)) &&
    new Set(selection.exclude).size === selection.exclude.length, 'invalid or ambiguous part selection');
  if (pose.part !== null) {
    // Ancestors supply transforms only. Every drawable must belong to this subtree.
    const byId = new Map(parts.map(p=>[p.id,p])), inside = new Set([selected.id]);
    for (const part of parts) {
      if (part.material === null) continue;
      for (let p = part; !inside.has(p.id); p = byId.get(p.parent)) {
        check(p.parent !== null, 'geometry outside selected part');
        inside.add(p.id);
      }
    }
  }
  for (const mat of m.materials) {
    check(color(mat.color) && vec(mat.rgb) && mat.rgb.every((v,i)=>
      near(v,parseInt(mat.color.slice(1+2*i,3+2*i),16)/255)), 'inconsistent material color');
    check(['metal','roughness','grain'].every(k=>!(k in mat) ||
      (Number.isFinite(mat[k]) && mat[k]>=0 && mat[k]<=1)) &&
      (!('emit' in mat) || (Number.isFinite(mat.emit) && mat.emit>=0)) &&
      (!('pattern' in mat) || ['plain','stone','wood','brushed'].includes(mat.pattern)), 'invalid material');
  }
  check(s.criticalTop === null || s.criticalTop === 'unknown' || names.has(s.criticalTop),
    'unknown critical part');
  check(s.target === null || s.target === 'tripo-h35', 'unknown provider');
  check(typeof s.authored === 'boolean' && typeof s.transparent === 'boolean' && Array.isArray(s.passes) &&
    isDeepStrictEqual(s.passes, passesFor({ ...s, passes:s.passes.filter(p=>!['alpha','authored'].includes(p)).join(',') })),
    'inconsistent passes');
  check(typeof s.background === 'string' && isDeepStrictEqual(lighting.studio,studio(s.background)),
    'invalid studio settings');
  const a = lighting.authored;
  check(s.authored ? a && [a.sky,a.horizon,a.light].every(color) && vec(a.sun) &&
    [a.ambient,a.intensity,a.exposure].every(n=>Number.isFinite(n) && n>=0) &&
    Number.isInteger(a.shadows) && a.shadows >= 0 &&
    (!('shadowRadius' in a) || Number.isFinite(a.shadowRadius)) &&
    (!('shadowCenter' in a) || vec(a.shadowCenter)) : a === null, 'inconsistent authored lighting');
  cameras(m, selected);
}

function checkMeasurements({ views, measurements, frame, settings, coverage }) {
  check(Array.isArray(measurements) && measurements.length === views.length, 'missing framing measurements');
  const pad = frame.margin-1, last = settings.width - 1 - pad;
  const { feature, status, counts } = coverage;
  const assessed = status === 'visible' || status === 'missing';
  check(feature === settings.criticalTop && (feature === null ? status === 'unrequested' :
    status === 'unknown' || (assessed && feature !== 'unknown')) &&
    counts && !Array.isArray(counts) && typeof counts === 'object' &&
    Object.keys(counts).length === (assessed ? views.length : 0), 'invalid coverage summary');
  measurements.forEach(({ view,pixels,rectangle,criticalPixels },i) => {
    check(view === views[i].id && positive(pixels) && vec(rectangle,4) &&
      rectangle.every(n=>Number.isInteger(n) && n>=pad && n<=last), 'empty or clipped measured output');
    const [x0,y0,x1,y1] = rectangle;
    check(x0<=x1 && y0<=y1 && pixels <= (x1-x0+1)*(y1-y0+1), 'invalid silhouette rectangle');
    if (assessed) check(Number.isInteger(counts[view]) && counts[view]>=0 && counts[view]<=pixels &&
      (criticalPixels === undefined || criticalPixels === counts[view]), 'invalid critical pixel count');
  });
  if (assessed) {
    const eligible = settings.target ? settings.inputViews : sides.filter(id=>Object.hasOwn(counts,id));
    check(eligible.length && eligible.some(id=>counts[id]>0) === (status === 'visible'),
      'critical coverage disagrees with input views');
  }
}

function checkFiles(m) {
  const route = routesFor(m);
  const expected = new Set(filesFor(m).map(f=>f.path));
  check(Array.isArray(m.files) && m.files.length === expected.size, 'incomplete file set');
  for (const f of m.files) {
    check(f.path === route(f.role,f.view,f.path) && expected.delete(f.path), 'missing or duplicate path');
    check(positive(f.bytes) && hash(f.sha256), 'invalid payload size or digest');
  }
  const handoff = handoffFor(m,m.files);
  check(isDeepStrictEqual(m.handoff,handoff) &&
    (!handoff || isDeepStrictEqual(Object.keys(m.handoff.inputs),handoff.order)),
    'invalid input mapping, order or size eligibility');
  const views = new Map([...m.views,...m.companions].map(v=>[v.id,v]));
  return (f,data) => {
    if (f.role === 'review') return;
    if (f.role === 'handoff') {
      check(data.equals(Buffer.from(JSON.stringify(handoff,null,2)+'\n')), 'handoff file does not match manifest');
      return;
    }
    const {width,height} = views.get(f.view);
    if (f.role === 'depth') {
      check(data.length === width*height*4, 'invalid raw depth length');
      return;
    }
    check(data.length >= 45 && data.subarray(0,16).toString('hex') === '89504e470d0a1a0a0000000d49484452' &&
      data.readUInt32BE(16) === width && data.readUInt32BE(20) === height && data[24] === 8 &&
      (data[25] === 6 || (data[25] === 2 && f.role !== 'alpha')), 'invalid PNG dimensions or format: ' + f.path);
  };
}

export function validateTurnaround(m, validateModel) {
  return checked(() => {
    check(m.preset === 'turnaround', 'unsupported version 2 preset');
    validateModel(m);
    checkSettings(m);
    checkMeasurements(m);
    const validatePayload = checkFiles(m);
    check(hash(m.packageId) && packageId(m) === m.packageId, 'manifest identity mismatch');
    return validatePayload;
  });
}
