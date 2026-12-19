import assert from 'node:assert/strict';
import test from 'node:test';
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
import {
  tools,
  home,
  read,
  resource,
  load,
  check,
  bundle,
  extract,
  audit,
  reference,
  digest,
} from '../skills/build-html-3d/scripts/source.mjs';
import { glb } from '../skills/build-html-3d/scripts/glb.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const cli = path.join(home, 'scripts', 'html3d.mjs');
const all = fs.readdirSync(path.join(home, 'assets', 'examples')).filter((f) => f.endsWith('.js'));
const { M } = tools;
test('Each README switches in place and carries the same two complete translations', () => {
  function translations(file, defaultLanguage) {
    const text = read(path.join(root, file));
    assert.doesNotMatch(text, /(?:href="|\]\()README[^)]*\.md/i);
    const sections = [...text.matchAll(/<details name="readme-language"( open)?>([\s\S]*?)<\/details>/g)];
    assert.equal(sections.length, 2);
    assert.equal(sections.filter(([, open]) => open).length, 1);
    // GitHub prefixes anchor names when it renders the Markdown.
    for (const language of ['en', 'zh-cn']) {
      assert.ok(text.includes('href="#user-content-guide-' + language + '"'));
    }
    return Object.fromEntries(sections.map(([, open, contents]) => {
      const language = contents.match(/name="guide-(en|zh-cn)"/)[1];
      assert.equal(!!open, language === defaultLanguage);
      assert.match(contents, /\]\(SECURITY\.md\)/);
      const body = contents.split('</summary>')[1];
      return [language, body.replace(/<a href="#user-content-guide-[a-z-]+"><kbd>[^<]+<\/kbd><\/a> · /, '')];
    }));
  }
  assert.deepEqual(translations('README.md', 'en'), translations('README.zh-CN.md', 'zh-cn'));
});
const validator = process.env.HTML3D_VALIDATOR
  ? createRequire(import.meta.url)(process.env.HTML3D_VALIDATOR)
  : null;

function rawGLB(bytes) {
  assert.equal(bytes.toString('ascii', 0, 4), 'glTF');
  assert.equal(bytes.readUInt32LE(4), 2);
  assert.equal(bytes.readUInt32LE(8), bytes.length);
  const end = 20 + bytes.readUInt32LE(12);
  assert.equal(end % 4, 0);
  const doc = JSON.parse(bytes.toString('utf8', 20, end));
  assert.equal(bytes.readUInt32LE(end + 4), 0x004e4942);
  assert.equal(doc.buffers[0].byteLength, bytes.length - end - 8);
  function get(id, index) {
    const a = doc.accessors[id],
      v = doc.bufferViews[a.bufferView];
    assert.ok(index >= 0 && index < a.count);
    const pos = end + 8 + v.byteOffset + (a.byteOffset || 0) + index * (v.byteStride || 4);
    if (a.componentType === 5125) return bytes.readUInt32LE(pos);
    return [0, 4, 8].map((i) => bytes.readFloatLE(pos + i));
  }
  return { doc, get };
}
for (const file of all) {
  test(file + ' builds, round-trips and exports matching indexed geometry', async () => {
    const src = resource('assets/examples/' + file),
      s = load(src),
      report = check(s);
    assert.ok(report.parts > 0 && report.triangles > report.parts);
    assert.ok(report.passed.length > 0);
    assert.equal(report.views[0].cropped + report.views[0].depthClipped, 0);
    const html = bundle(src, s.config.title);
    assert.equal(
      read(path.join(root, 'examples', file.replace('.js', '.html'))),
      html,
      'Rebuild demos with npm run examples -- --replace'
    );
    assert.equal(audit(html).reference, false);
    assert.equal(extract(html), src);
    assert.ok(html.includes(resource('LICENSE').trim()));
    assert.doesNotMatch(html, /<script\b[^>]*\bsrc\s*=|\bfetch\s*\(|https?:\/\//i);
    const bytes = glb(s);
    const { doc, get } = rawGLB(bytes);
    const bodies = [];
    function visit(index, parent) {
      const n = doc.nodes[index];
      const mat = M.multiply(parent, n.matrix || M.identity());
      if (n.mesh !== undefined) {
        const part = s.node(n.name);
        const primitive = doc.meshes[n.mesh].primitives[0];
        const attrs = primitive.attributes;
        assert.equal(doc.accessors[primitive.indices].count, part.mesh.indices.length);
        for (let k = 0; k < part.mesh.indices.length; k++) {
          const j = get(primitive.indices, k);
          assert.equal(j, part.mesh.indices[k]);
          const a = M.transform(mat, get(attrs.POSITION, j));
          const b = M.transform(
            part.world,
            part.mesh.vertices[part.mesh.faces[Math.floor(k / 3)][k % 3]]
          );
          assert.ok(M.length(M.minus(a, b)) < 1e-5);
          assert.ok(Math.abs(M.length(get(attrs.NORMAL, j)) - 1) < 1e-5);
        }
        bodies.push(n.name);
      }
      for (const i of n.children || []) visit(i, mat);
    }
    const world = doc.nodes[0];
    assert.deepEqual(world.rotation, [-Math.SQRT1_2, 0, 0, Math.SQRT1_2]);
    assert.equal(world.scale?.[0] ?? 1, s.config.metresPerUnit ?? 1);
    for (const i of world.children) visit(i, M.identity());
    assert.deepEqual(
      bodies.sort(),
      Array.from(s.draws)
        .filter((n) => n.shown)
        .map((n) => n.id)
        .sort()
    );
    if (validator) {
      const result = await validator.validateBytes(new Uint8Array(bytes));
      assert.equal(
        result.issues.numErrors + result.issues.numWarnings,
        0,
        JSON.stringify(result.issues.messages)
      );
    }
  });
}
test('Commands are independent of working directory, reject accidental overwrite and preserve source', (t) => {
  const dir = fs.mkdtempSync(path.join(root, '.html3d-test-'));
  const outputNames = ['example source.js', 'model output.html', 'back.js'];
  t.after(() => {
    for (const k of outputNames) {
      const f = path.join(dir, k);
      if (fs.existsSync(f)) fs.unlinkSync(f);
    }
    fs.rmdirSync(dir);
  });
  const run = (...args) => spawnSync(process.execPath, [cli, ...args], { cwd: dir, encoding: 'utf8' });
  const [src, html, back] = outputNames;
  assert.equal(run('init', src).status, 0);
  assert.notEqual(run('init', src).status, 0);
  assert.equal(run('build', src, html).status, 0);
  assert.notEqual(run('build', src, html).status, 0);
  assert.equal(run('build', src, html, '--force').status, 0);
  assert.equal(run('audit', html).status, 0);
  assert.equal(run('extract', html, back).status, 0);
  assert.equal(read(path.join(dir, src)), read(path.join(dir, back)));
  assert.notEqual(run('init', back, '--example', '../viewer/math', '--force').status, 0);
  assert.notEqual(run('build', src, src, '--force').status, 0);
  assert.equal(read(path.join(dir, src)), resource('assets/examples/starter.js'));
});
test('Packaging carries notice, treats titles as text, and detects template drift', () => {
  const raw = "s.set({title:'<Photo> & copy @@TITLE@@'});s.box('cube',[0,0,0],[1,1,1],'#123456');";
  const html = bundle(raw, load(raw).config.title);
  assert.ok(html.includes('<title>&lt;Photo&gt; &amp; copy @@TITLE@@</title>'));
  assert.equal(audit(html).sceneSha256, digest(raw));
  assert.throws(
    () => audit(html.replace('<head>', '<head><script src="extra.js"></script>')),
    /differs/
  );
  assert.throws(() => load('let x="</ScRiPt >"'), /delimiters/);
  assert.throws(() => reference(cli), /PNG/);
  assert.equal(read(path.join(root, 'LICENSE')), resource('LICENSE'));
});
test('Each offline document authorizes just its two generated script bodies', () => {
  const source = 's.set({ title: "@@SCRIPTS@@" });\r\ns.box("a",[0,0,0],[1,1,1],"#123456");';
  const html = bundle(source, '@@SCRIPTS@@');
  assert.match(html, /<title>@@SCRIPTS@@<\/title>/);
  const allowed = html.match(/script-src ([^;]+);/)[1].split(' ');
  const bodies = Array.from(html.matchAll(/<script [^>]+>([\s\S]*?)<\/script>/g), (m) => m[1]);
  assert.equal(bodies.length, 2);
  assert.deepEqual(allowed, bodies.map((body) =>
    "'sha256-" + createHash('sha256').update(body.replaceAll('\r\n', '\n')).digest('base64') + "'"
  ));
  assert.throws(() => audit(html.replace('#123456', '#123457')), /differs/);
  assert.throws(() => bundle('</script>', ''), /delimiters/);
  assert.throws(() => bundle(source, '', 'src="remote"'), /reference/);
});
test('Spatial readout, physical controls and puzzle state respond to actual events', () => {
  const signal = load(resource('assets/examples/signal.js'));
  const original = signal.labels[0].text();
  signal.hooks.key({ key: 'd' });
  assert.notEqual(signal.labels[0].text(), original);
  const game = load(resource('assets/examples/relay.js'));
  const start = game.config.status();
  game.hooks.pick({ part: game.node('led-7') });
  assert.notEqual(game.config.status(), start);
  game.actions[0].run();
  assert.equal(game.config.status(), start);
  const fan = load(resource('assets/examples/fan.js'));
  const viewer = { time: 0, setPlaying() {}, show() {} };
  fan.actions.at(-1).run(viewer);
  fan.animate(2, 0);
  assert.ok(fan.actions.at(-1).pressed());
  assert.equal(fan.point('key-3')[2] < fan.point('key-0')[2], true);
});
