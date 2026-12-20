// A flat package has no authored path components. Treat the manifest as untrusted on read.
import fs from 'node:fs';
import { basename, dirname, join, resolve } from 'node:path';
import { createHash } from 'node:crypto';

const axes = {
  front: [1, 3, 2], right: [2, 3, -1], top: [1, 2, -3],
  left: [-2, 3, 1], back: [-1, 3, -2], bottom: [1, -2, 3],
};
const roles = ['beauty', 'clay', 'mask', 'part', 'material', 'depth', 'depth-preview', 'normals', 'lines'];
const units = { mm: 0.001, cm: 0.01, m: 1 };
const digest = data => createHash('sha256').update(data).digest('hex');
const positive = n => Number.isSafeInteger(n) && n > 0;
const vector = (v, size = 3) => Array.isArray(v) && v.length === size && v.every(Number.isFinite);
function check(ok, reason) {
  if (!ok) throw Error('Export package: ' + reason);
}

export function plan(role, view, path) {
  if (role === 'sheet') {
    check(view === null && (path === 'sheet.svg' || path === 'sheet.png'), 'invalid sheet path');
    return path;
  }
  check(typeof view === 'string' && Object.hasOwn(axes, view), 'unknown view');
  check(roles.includes(role), 'unknown role');
  const ext = role === 'depth' ? 'f32' : role === 'lines' ? 'svg' : 'png';
  const name = view + '-' + role + '.' + ext;
  check(path === undefined || path === name, 'invalid file path');
  return name;
}

function index(rows) {
  check(Array.isArray(rows) && rows.length, 'empty table');
  const map = new Map();
  for (const row of rows) {
    check(positive(row.id) && row.id <= 0xffffff && !map.has(row.id), 'invalid or duplicate ID');
    map.set(row.id, row);
  }
  return map;
}

function finite(key, value) {
  check(typeof value !== 'number' || Number.isFinite(value), 'nonfinite value');
  return value;
}

function validateModel(m) {
  if ('snapshotId' in m)
    check(typeof m.snapshotId === 'string' && /^[a-f0-9]{64}$/.test(m.snapshotId), 'invalid snapshot ID');
  check(Number.isFinite(m.metresPerUnit) && m.metresPerUnit > 0 &&
    (!('sourceUnit' in m) || (typeof m.sourceUnit === 'string' && units[m.sourceUnit] === m.metresPerUnit)) &&
    typeof m.settings?.units === 'string' && Object.hasOwn(units, m.settings.units), 'inconsistent units');
  check(Array.isArray(m.losses) && m.losses.every(s => typeof s === 'string'), 'invalid losses');
  if ('lossClasses' in m)
    check(Array.isArray(m.lossClasses) && m.lossClasses.length === m.losses.length &&
      m.lossClasses.every(c => ['omission','precision','approximation'].includes(c)), 'invalid loss classes');
  for (const flag of ['hidden','transparent'])
    if (flag in m.settings) check(typeof m.settings[flag] === 'boolean', 'invalid display flag');
  check(vector(m.bounds.min) && vector(m.bounds.max) &&
    m.bounds.min.every((x, i) => x <= m.bounds.max[i]), 'invalid bounds');

  const parts = index(m.parts), materials = index(m.materials), names = new Set(), visited = new Set();
  for (const p of parts.values()) {
    check(typeof p.name === 'string' && p.name.trim() && !names.has(p.name), 'invalid part name');
    names.add(p.name);
    check(p.material === null || materials.has(p.material), 'unknown material');
    check(vector(p.world, 16) && vector(p.pivot) && p.pivot.every((x, i) => x === p.world[12 + i])
      && [3, 7, 11].every(i => p.world[i] === 0) && p.world[15] === 1, 'invalid transform');
    const [a,b,c,,d,e,f,,g,h,i] = p.world;
    const det = a*(e*i-f*h) - b*(d*i-f*g) + c*(d*h-e*g);
    check(Number.isFinite(det) && det !== 0, 'singular transform');
    const chain = new Set();
    for (let id = p.id; id !== null && !visited.has(id); id = parts.get(id).parent) {
      check(parts.has(id) && !chain.has(id), 'invalid parent chain');
      chain.add(id);
    }
    for (const id of chain) visited.add(id);
  }
  check(m.parts.some(p => p.material !== null), 'empty geometry');
  check(Number.isFinite(m.pose.time) && m.pose.time >= 0 &&
    (m.pose.part === null || names.has(m.pose.part)), 'invalid pose');

  check(Array.isArray(m.views) && m.views.length, 'missing views');
}

async function validate(m) {
  if (m?.version === 2) {
    const { validateTurnaround } = await import('./turnaround/verify.mjs');
    return validateTurnaround(m, validateModel);
  }
  check(m?.version === 1, 'unsupported version');
  validateModel(m);
  const views = new Set();
  for (const v of m.views) {
    check(typeof v.id === 'string' && Object.hasOwn(axes, v.id) && !views.has(v.id), 'invalid view ID');
    views.add(v.id);
    check(positive(v.width) && positive(v.height) && vector(v.origin) &&
      Number.isFinite(v.ppu) && v.ppu > 0 && v.ppu === m.views[0].ppu &&
      Number.isFinite(v.near) && Number.isFinite(v.far) && v.near >= 0 && v.far > v.near, 'invalid camera');
    for (const key of ['width','height'])
      if (key in m.settings) check(m.settings[key] === v[key], 'inconsistent dimensions');
    [v.right, v.up, v.forward].forEach((dir, i) => {
      const axis = axes[v.id][i];
      check(vector(dir) && dir.every((x, j) => x === (j + 1 === Math.abs(axis) ? Math.sign(axis) : 0)),
        'invalid view axes');
    });
  }

  check(Array.isArray(m.files) && m.files.length, 'empty package');
  const paths = new Set();
  for (const f of m.files) {
    check(f.path === plan(f.role, f.view, f.path) && (f.view === null || views.has(f.view)), 'invalid file');
    check(!paths.has(f.path), 'filename collision');
    paths.add(f.path);
    check(positive(f.bytes) && typeof f.sha256 === 'string' && /^[a-f0-9]{64}$/.test(f.sha256), 'invalid digest');
  }
  if ('passes' in m.settings) {
    const passes = m.settings.passes;
    check(Array.isArray(passes) && new Set(passes).size === passes.length, 'invalid pass list');
    for (const role of passes) {
      if (role === 'sheet') {
        for (const file of ['sheet.svg','sheet.png']) check(paths.delete(file), 'incomplete sheet');
      } else {
        for (const view of views) check(paths.delete(plan(role,view)), 'missing pass');
      }
    }
    check(!paths.size, 'undeclared pass');
  }
}

const stat = path => fs.lstatSync(path, { throwIfNoEntry: false });
function directoryAt(path, create = false) {
  const parent = dirname(path);
  if (parent !== path) directoryAt(parent, create);
  if (create && !stat(path)) fs.mkdirSync(path);
  check(stat(path)?.isDirectory(), 'expected real directory without links');
}

export async function verify(directory) {
  const root = resolve(directory);
  directoryAt(root);
  function read(name) {
    const path = join(root, name), info = stat(path);
    check(info?.isFile() && info.nlink === 1, 'missing or linked file');
    return fs.readFileSync(path);
  }
  const m = JSON.parse(new TextDecoder('utf8', { fatal: true }).decode(read('manifest.json')), finite);
  const validatePayload = await validate(m);
  const names = new Set(fs.readdirSync(root));
  check(names.size === m.files.length + 1 && names.has('manifest.json'), 'unexpected package contents');
  for (const f of m.files) {
    check(names.has(f.path), 'missing payload');
    const data = read(f.path);
    check(data.length === f.bytes && digest(data) === f.sha256, 'checksum mismatch');
    validatePayload?.(f, data);
  }
  return m;
}

// Do the same non-writing preflight for dry runs, then recheck when staging.
export function destination(directory) {
  const root = resolve(directory);
  check(directory.trim() && basename(root) && !stat(root), 'output already exists or is empty');
  for (let p = dirname(root); ; p = dirname(p)) {
    const info = stat(p);
    if (info) check(info.isDirectory(), 'expected real directory without links');
    if (dirname(p) === p) break;
  }
  return root;
}

export async function publish(directory, metadata, entries) {
  const root = destination(directory);
  const turnaround = metadata.version === 2 ? await import('./turnaround/verify.mjs') : null;
  const route = turnaround ? turnaround.routesFor(metadata) : plan;
  const files = entries.map(({ role, view, path, data }) => ({
    role, view, path: route(role, view, path), bytes: Buffer.byteLength(data), sha256: digest(data),
  }));
  const record = { ...metadata, files };
  if (turnaround) record.packageId = turnaround.packageId(record);
  const json = JSON.stringify(record, finite, 2) + '\n';
  await validate(JSON.parse(json));
  directoryAt(dirname(root), true);
  const stage = fs.mkdtempSync(join(dirname(root), '.html3d-export-'));
  const written = [];
  function write(name, data) {
    const path = join(stage, name);
    const fd = fs.openSync(path, 'wx');
    written.push(path);
    try {
      fs.writeFileSync(fd, data);
    } finally {
      fs.closeSync(fd);
    }
  }
  try {
    files.forEach((file, i) => write(file.path, entries[i].data));
    write('manifest.json', json);
    const manifest = await verify(stage);
    check(!stat(root), 'output already exists');
    fs.renameSync(stage, root);
    return manifest;
  } catch (error) {
    for (const file of written) fs.unlinkSync(file);
    fs.rmdirSync(stage);
    throw error;
  }
}
