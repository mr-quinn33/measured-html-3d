// Run from a Git checkout. Never import a file being checked.
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { lstatSync, readFileSync, realpathSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const cwd = realpathSync(fileURLToPath(new URL('../', import.meta.url)));
const decoder = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true });

function lint(file, data) {
  const text = decoder.decode(data);
  if (text.startsWith('\uFEFF')) throw Error('Unexpected BOM');
  if (/[\r\0\t]/.test(text)) throw Error('Use LF, spaces and no NUL');
  if (/ +$/m.test(text)) throw Error('Trailing spaces');
  if (!text.endsWith('\n')) throw Error('Missing final newline');
  if (file.endsWith('.json')) {
    try {
      JSON.parse(text);
    } catch {
      throw Error('Invalid JSON');
    }
  }
  if (/\.[cm]?js$/.test(file)) {
    const type = file.endsWith('.mjs') ? 'module' : 'commonjs';
    const result = spawnSync(process.execPath, ['--check', '--input-type=' + type], {
      cwd, input: data, timeout: 15000, windowsHide: true
    });
    if (result.status !== 0) throw Error('JS syntax check failed');
  }
}

if (process.argv.includes('--self-test')) {
  lint('ok.mjs', Buffer.from('export default 1;\n'));
  for (const bad of ['a\r\n', 'a \n', 'x', '\uFEFFx\n', '\t\n', '\0\n', [255, 10]]) {
    assert.throws(() => lint('bad.md', Buffer.from(bad)));
  }
  assert.throws(() => lint('bad.js', Buffer.from('let = ;\n')), /syntax/);
  assert.throws(() => lint('bad.json', Buffer.from('{]\n')), /JSON/);
  console.log('Style self-test passed');
} else {
  const list = execFileSync('git', ['ls-files', '-z', '--cached', '--others', '--exclude-standard'], { cwd });
  const files = decoder.decode(list).split('\0').filter(Boolean);
  if (!files.length) throw Error('No checkout files found');
  for (const file of files) {
    if (/\.(png|jpg|glb|zip)$/i.test(file)) continue;
    try {
      const path = resolve(cwd, file);
      if (!lstatSync(path).isFile() || realpathSync(path) !== path) throw Error('Expected regular file');
      lint(file, readFileSync(path));
    } catch (error) {
      console.error(JSON.stringify(file), error.code || error.message);
      process.exitCode = 1;
    }
  }
  if (!process.exitCode) console.log('Style check passed');
}
