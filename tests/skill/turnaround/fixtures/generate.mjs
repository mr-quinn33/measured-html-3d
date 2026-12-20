import {mkdirSync, writeFileSync} from 'node:fs';
import {join, resolve} from 'node:path';
import {chest, basin, symmetric, wide, tall, shallow} from './index.mjs';

if (process.argv.length !== 3 || !process.argv[2].trim()) throw Error('Supply a new fixture directory');
const out = resolve(process.argv[2]);
mkdirSync(out);
for (const [name, source] of Object.entries({chest, basin, symmetric, wide, tall, shallow})) {
  writeFileSync(join(out, name+'.js'), source, {flag:'wx'});
}
