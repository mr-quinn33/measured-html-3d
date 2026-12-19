// Read manifests as data. No install, registry access or workflow execution.
import { strict as assert } from 'node:assert';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

process.chdir(fileURLToPath(new URL('../', import.meta.url)));

function inventory(pkg, paths) {
  for (const field of ['dependencies', 'optionalDependencies', 'peerDependencies',
    'devDependencies', 'bundleDependencies', 'bundledDependencies', 'workspaces']) {
    if (field in pkg) throw Error('Review package field ' + field);
  }
  for (const script of Object.keys(pkg.scripts || {})) {
    if (/^(?:pre|post)?(?:install|prepare|publish|pack|publishOnly)$/.test(script))
      throw Error('Review lifecycle hook');
  }
  for (const path of paths) {
    if (/^\.github\/workflows\//i.test(path)) throw Error('Review hosted workflow');
    if (path !== 'package.json' && /(^|\/)(?:package\.json|(?:npm-shrinkwrap|package-lock)\.json|yarn\.lock|pnpm-lock\.yaml|bun\.lockb?|requirements[^/]*\.txt|pyproject\.toml)$/i.test(path))
      throw Error('Review additional dependency manifest');
  }
  return {
    name: pkg.name, version: pkg.version, license: pkg.license,
    node: pkg.engines.node, runtimePackages: [], hostedWorkflows: [],
    externalTestTools: ['playwright-core', 'gltf-validator', 'Chrome'],
    optionalAdapterTools: ['Blender 5.2.6', 'Unreal Editor 5.8.4', 'Three.js r187 for tests'],
    packaging: 'Git and Python 3.10+ standard library'
  };
}

const pkg = JSON.parse(readFileSync('package.json', 'utf8'));
const files = execFileSync('git', ['ls-files', '-z', '--cached', '--others', '--exclude-standard'],
  { encoding: 'utf8' }).split('\0').filter(Boolean);
if (existsSync('.github/workflows')) {
  for (const file of readdirSync('.github/workflows')) files.push('.github/workflows/' + file);
}
const result = inventory(pkg, files);
if (process.argv[2] === '--self-test') {
  assert.throws(() => inventory({ ...pkg, dependencies: { unexpected: '*' } }, files), /dependencies/);
  assert.throws(() => inventory(pkg, [...files, '.github/workflows/run.yml']), /hosted/);
  assert.throws(() => inventory(pkg, [...files, 'tools/package-lock.json']), /manifest/);
  assert.throws(() => inventory({ ...pkg, scripts: { postinstall: 'exit' } }, files), /hook/);
}
console.log(JSON.stringify(result, null, 2));
