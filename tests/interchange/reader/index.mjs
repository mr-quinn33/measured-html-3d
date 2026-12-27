// Keep filesystem access and the optional Khronos validator in test tooling.
import { readFileSync, realpathSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { createRequire } from 'node:module';
import { readAsset as readBytes } from '../../../skills/build-html-3d/scripts/export/reader.mjs';
export { point } from '../../../skills/build-html-3d/scripts/export/reader.mjs';

function input(file) {
  const dir = typeof file === 'string' && dirname(realpathSync(file));
  const bytes = dir ? readFileSync(file) : Buffer.from(file);
  function resource(uri) {
    if (!dir || typeof uri !== 'string' || !/^[\w.-]+(?:\/[\w.-]+)*$/.test(uri)
      || uri.split('/').some(x => x.endsWith('.'))) throw Error('Invalid relative URI');
    const path = resolve(dir,uri);
    if (realpathSync(path) !== path) throw Error('Redirected resource');
    return readFileSync(path);
  }
  return {bytes,resource};
}

export function readAsset(file, options) {
  const {bytes,resource} = input(file);
  return readBytes(bytes, options, resource);
}

export async function validateAsset(file) {
  const {bytes,resource} = input(file);
  const validator = createRequire(import.meta.url)(process.env.HTML3D_VALIDATOR || 'gltf-validator');
  return validator.validateBytes(new Uint8Array(bytes), {
    externalResourceFunction: async uri => new Uint8Array(resource(uri)),
  });
}
