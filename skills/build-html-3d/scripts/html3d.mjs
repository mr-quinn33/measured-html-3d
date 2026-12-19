#!/usr/bin/env node
import { parseArgs } from 'node:util';
import path from 'node:path';
import fs from 'node:fs';
import { home, read, output, load, check, bundle, reference, audit, extract } from './source.mjs';

const examples = fs
  .readdirSync(path.join(home, 'assets/examples'))
  .filter((name) => name.endsWith('.js'))
  .map((name) => name.slice(0, -3))
  .sort();
const usage = `Measured HTML 3D
  node html3d.mjs init scene.js [--example ${examples.join('|')}]
  node html3d.mjs check scene.js
  node html3d.mjs build scene.js scene.html [--reference picture.png]
  node html3d.mjs extract scene.html editable.js
  node html3d.mjs audit scene.html
  node html3d.mjs glb scene.js scene.glb
  node html3d.mjs fit landmarks.json

Use --force only to replace a known output. Create the parent directory first.
The build, check and glb commands run trusted scene code. The audit command checks
the packaging template without executing the input. Use preview.mjs for a browser test.`;

async function main() {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: {
      example: { type: 'string' },
      reference: { type: 'string' },
      force: { type: 'boolean' },
      help: { type: 'boolean', short: 'h' },
    },
  });
  const [command, src, dest] = positionals;
  if (values.help || !command || command === 'help') {
    console.log(usage);
    return;
  }
  const arity = { init: 2, check: 2, build: 3, extract: 3, audit: 2, glb: 3, fit: 2 };
  if (arity[command] !== positionals.length) throw Error(usage);
  if (values.example !== undefined && command !== 'init') throw Error('--example is for init');
  if (values.reference !== undefined && command !== 'build') throw Error('--reference is for build');
  const save = (file, data, sources) => output(file, data, values.force, sources);
  const extension = (file, ext) => {
    if (!ext.includes(path.extname(file).toLowerCase()))
      throw Error('Expected ' + ext.join(' or ') + ' output');
  };
  if (command === 'init') {
    extension(src, ['.js']);
    const name = values.example || 'starter';
    if (!examples.includes(name)) throw Error('Choose an example: ' + examples.join(', '));
    const file = path.join(home, 'assets/examples', name + '.js');
    return save(src, read(file), [file]);
  }
  if (command === 'fit') {
    const { fit } = await import('./fit.mjs');
    const result = fit(JSON.parse(read(src)));
    if (result.withinTolerance === false) process.exitCode = 1;
    return result;
  }
  if (command === 'audit') return audit(read(src));
  if (command === 'extract') {
    extension(dest, ['.js']);
    return save(dest, extract(read(src)), [src]);
  }
  const source = read(src),
    scene = load(source),
    report = check(scene);
  if (command === 'check') return report;
  if (command === 'glb') {
    extension(dest, ['.glb']);
    const { glb } = await import('./glb.mjs');
    return { ...report, output: save(dest, glb(scene), [src]) };
  }
  extension(dest, ['.html', '.htm']);
  const html = bundle(source, scene.config.title, reference(values.reference));
  audit(html);
  return { ...report, output: save(dest, html, [src, values.reference].filter(Boolean)) };
}
main()
  .then((data) => {
    if (data) console.log(JSON.stringify(data, null, 2));
  })
  .catch((error) => {
    console.error('html3d: ' + error.message);
    if (process.env.HTML3D_DEBUG) console.error(error.stack);
    process.exitCode = 1;
  });
