// Shared source and file operations. Never use a user's current working directory to find the skill.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { createHash, randomUUID } from 'node:crypto';

export const home = fileURLToPath(new URL('../', import.meta.url));
export const read = (file) =>
  fs
    .readFileSync(file, 'utf8')
    .replace(/^\uFEFF/, '')
    .replace(/\r\n?/g, '\n');
export const resource = (name) => read(path.join(home, name));
export const digest = (data) => createHash('sha256').update(data).digest('hex');
const parts = ['math', 'geometry', 'visibility', 'scene'];
const core = parts.map((f) => resource('assets/viewer/' + f + '.js')).join('\n');
const runtime = [
  core,
  ...['renderer', 'controls'].map((f) => resource('assets/viewer/' + f + '.js')),
].join('\n');
export const tools = vm.runInNewContext(core + '\n({M, Geometry, createScene})');
export function output(file, data, force = false, sources = []) {
  const dir = fs.realpathSync(path.dirname(path.resolve(file)));
  const dest = path.join(dir, path.basename(file));
  const filenameKey = (p) => (process.platform === 'win32' ? p.toLowerCase() : p);
  const real = sources.map((p) => filenameKey(fs.realpathSync(p)));
  if (real.includes(filenameKey(dest))) throw Error('Output would replace the source');
  const old = fs.lstatSync(dest, { throwIfNoEntry: false });
  if (old && (!force || !old.isFile() || old.nlink !== 1)) {
    throw Error(
      'Output already exists. Choose a new filename or use --force on a regular output file.'
    );
  }
  if (!old) fs.writeFileSync(dest, data, { flag: 'wx' });
  else {
    const tmp = path.join(dir, '.html3d-' + randomUUID() + '.tmp');
    fs.writeFileSync(tmp, data, { flag: 'wx' });
    try {
      fs.renameSync(tmp, dest);
    } finally {
      if (fs.existsSync(tmp)) fs.unlinkSync(tmp);
    }
  }
  return { file: path.basename(dest), bytes: Buffer.byteLength(data), sha256: digest(data) };
}

function safeText(value) {
  return String(value).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
}
function checkDelimiters(source) {
  if (/<\/script|<!--/i.test(source))
    throw Error('Escape HTML script delimiters in scene strings (use \\x3c for <).');
}
export function load(source) {
  // This runs a trusted program. A vm context is for lexical separation, never a security sandbox.
  checkDelimiters(source);
  const code = '"use strict";\n(function design(s){\n' + source + '\n})';
  try {
    const program = new vm.Script(code, { filename: 'design.js', lineOffset: -2 });
    return tools.createScene(program.runInNewContext({ console }));
  } catch (e) {
    const place = e.stack?.match(/design\.js:\d+(?::\d+)?/)?.[0];
    if (place) throw new Error(place + ' ' + e.message, { cause: e });
    throw e;
  }
}
export function check(scene) {
  const passed = [];
  for (const { label, run } of scene.checks) {
    try {
      const result = run(scene);
      if (result === false || typeof result?.then === 'function')
        throw Error('Expected a passing, synchronous check');
      passed.push(label);
    } catch (e) {
      throw Error('Test "' + label + '" failed. ' + e.message);
    }
  }
  const views = scene.views.map(({ id, spec }) => {
    const cam = scene.camera(id, 1200, 1200 / spec.aspect);
    let cropped = 0,
      behind = 0,
      points = 0;
    scene.update();
    for (const part of scene.draws)
      if (part.shown) {
        for (const v of part.mesh.vertices) {
          const [x, y, d] = cam.project(tools.M.transform(part.world, v));
          points++;
          if (d < cam.near || d > cam.far) behind++;
          else if (x < 0 || x > cam.width || y < 0 || y > cam.height) cropped++;
        }
      }
    if (points === 0 || behind === points)
      throw Error('No vertices within depth range for camera ' + id);
    return { id, points, cropped, depthClipped: behind };
  });
  return {
    title: scene.config.title,
    parts: scene.draws.length,
    geometryCount: new Set(scene.draws.map((n) => n.mesh)).size,
    triangles: scene.draws.reduce((sum, n) => sum + n.mesh.faces.length, 0),
    views,
    passed,
  };
}
export function reference(file) {
  if (!file) return '';
  const data = fs.readFileSync(file);
  const type =
    data.subarray(0, 8).toString('hex') === '89504e470d0a1a0a'
      ? 'png'
      : data.subarray(0, 3).toString('hex') === 'ffd8ff'
        ? 'jpeg'
        : data.toString('ascii', 0, 4) === 'RIFF' && data.toString('ascii', 8, 12) === 'WEBP'
          ? 'webp'
          : null;
  if (!type) throw Error('Provide a local PNG, JPEG or WebP reference');
  return 'src="data:image/' + type + ';base64,' + data.toString('base64') + '"';
}
export function bundle(source, title, ref = '') {
  checkDelimiters(source);
  if (ref && !/^src="data:image\/(?:png|jpeg|webp);base64,[A-Za-z0-9+/=]+"$/.test(ref))
    throw Error('Invalid embedded reference');
  const values = {
    TITLE: safeText(title),
    DESIGN: source,
    CSS: resource('assets/viewer/style.css'),
    LICENSE: resource('LICENSE').trim(),
    RUNTIME: runtime,
    SOURCE: ref,
  };
  // Hash the exact script bodies after templating and HTML newline normalization.
  // This confines inline execution to the two trusted scripts in this build.
  const template = resource('assets/viewer/shell.html');
  const render = () => template.replace(/@@([A-Z]+)@@/g, (marker, k) => values[k] ?? marker);
  const scripts = [...render().matchAll(/<script id="(author|runtime)">([\s\S]*?)<\/script>/g)];
  if (scripts.map(([, id]) => id).join() !== 'author,runtime') throw Error('Invalid script layout');
  const policy = scripts.map(([, , body]) => {
    const hash = createHash('sha256').update(body.replace(/\r\n?/g, '\n')).digest('base64');
    return "'sha256-" + hash + "'";
  });
  values.SCRIPTS = policy.join(' ');
  return render();
}
export function extract(html) {
  const marker = '<script id="author">\nfunction design(s) {\n';
  const first = html.indexOf(marker);
  const last = html.indexOf('\n}\n</script>', first + marker.length);
  if (first === -1 || last === -1) throw Error('No recognizable embedded design source');
  return html.slice(first + marker.length, last);
}
export function audit(html) {
  // This is a reproducibility check, not a general HTML or JavaScript security scan.
  const source = extract(html);
  const title = html.match(/<title>([^<]*)<\/title>/)?.[1];
  const ref =
    html.match(
      /<img id="source" alt="Reference" (src="data:image\/(?:png|jpeg|webp);base64,[A-Za-z0-9+/=]+")?>/
    )?.[1] || '';
  if (title === undefined) throw Error('Missing title');
  const text = title.replaceAll('&lt;', '<').replaceAll('&gt;', '>').replaceAll('&amp;', '&');
  if (bundle(source, text, ref) !== html)
    throw Error(
      'File differs from this toolkit version. Check the shell, script and inline resources.'
    );
  return { sha256: digest(html), sceneSha256: digest(source), reference: !!ref, templateMatch: true };
}
