#!/usr/bin/env node
import { parseArgs } from 'node:util';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

const home = fileURLToPath(new URL('../', import.meta.url));
const examples = process.argv[2] === 'doctor' ? ['NAME'] : fs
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
  node html3d.mjs asset INPUT.js NEW_DIR [--preset geometry|textured|animated|editable]
    [--duration SECONDS] [--fps RATE] [--dry-run] [--strict] [--json]
  node html3d.mjs fit landmarks.json
  node html3d.mjs doctor [--full] [--json] [--quiet] [--browser PATH]
  node html3d.mjs views|maps INPUT NEW_DIR [--size WxH] [--views front,right,top]
    [--passes all|LIST] [--part NAME] [--time SECONDS] [--units mm|cm|m]
    [--pairs JSONFILE] [--hidden] [--transparent] [--browser PATH]
    [--dry-run] [--strict] [--json]

Views default to beauty,clay,lines,sheet. Maps default to mask,part,material,depth,depth-preview,normals.
Use comma-separated lists. Both commands run trusted .js or matching kit HTML even in dry runs.
Strict mode rejects omitted motion or interactions. Export directories must be new.

Use --force only to replace a known output. Create the parent directory first.
Asset runs trusted scene code even for a dry run. Build, check and glb also run trusted code. The audit command checks
the packaging template without executing the input. Use preview.mjs for a browser test.`;

const action = process.argv[2];
const technical = ['doctor', 'views', 'maps', 'asset'].includes(action);

async function main() {
  if (technical) {
    const string = { type: 'string' }, flag = { type: 'boolean' };
    const common = { json: flag, browser: string, help: { ...flag, short: 'h' } };
    const { values, positionals } = parseArgs({
      args: process.argv.slice(3), allowPositionals: true,
      options: action === 'doctor' ? { ...common, full: flag, quiet: flag } :
        action === 'asset' ? {
          json: flag, help: common.help, preset: string, duration: string, fps: string,
          strict: flag, 'dry-run': flag,
        } : {
        ...common, size: string, views: string, passes: string, part: string, time: string,
        units: string, pairs: string, hidden: flag, transparent: flag, strict: flag, 'dry-run': flag,
      },
    });
    if (values.help) return console.log(usage);
    if (action === 'doctor') {
      if (positionals.length) throw Error('doctor takes options only');
      const { doctor } = await import('./doctor.mjs');
      await doctor(values);
      return;
    }
    if (positionals.length !== 2) throw Error('Expected INPUT NEW_DIR');
    const report = action === 'asset'
      ? await (await import('./export/package.mjs')).runAsset(...positionals, values)
      : await (await import('./export/run.mjs')).run(action, ...positionals, values);
    if (values.json) return report;
    console.log((report.dryRun ? 'Planned ' : 'Wrote ') + report.files.length + ' files');
    if (action === 'asset') console.log(report.bytes + ' bytes');
    console.log(report.files.join('\n'));
    for (const loss of report.losses) console.log(loss);
    return;
  }
  const { read, output, load, check, bundle, reference, audit, extract } = await import('./source.mjs');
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
    if (technical && process.argv.includes('--json')) {
      console.error(JSON.stringify({ ok: false, error: error.message }));
      process.exitCode = 1;
      return;
    }
    console.error('html3d: ' + error.message);
    if (process.env.HTML3D_DEBUG) console.error(error.stack);
    process.exitCode = 1;
  });
