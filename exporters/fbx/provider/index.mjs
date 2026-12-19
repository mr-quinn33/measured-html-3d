import { spawn } from 'node:child_process';
import { lstat, mkdtemp, open, readFile, readdir, rename, rm } from 'node:fs/promises';
import { basename, dirname, isAbsolute, join, parse, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const driver = fileURLToPath(new URL('./driver.py', import.meta.url));
const setup = 'Supply an absolute path to trusted Blender 5.2.6 with glTF and FBX enabled, or keep the portable package.';

async function existing(path, file = false) {
  if (typeof path !== 'string' || !isAbsolute(path) || resolve(path) !== path) {
    throw Error('Use a normalized absolute local path.');
  }
  let first = true;
  for (let p = path; ; p = dirname(p)) {
    const stat = await lstat(p);
    if (stat.isSymbolicLink() || !(file && first ? stat.isFile() : stat.isDirectory())) {
      throw Error('Expected ordinary local files and directories without links.');
    }
    if (p === parse(p).root) break;
    first = false;
  }
}

async function vacant(path) {
  if (typeof path !== 'string' || !isAbsolute(path) || resolve(path) !== path ||
      /[<>:"|?*\x00-\x1f]|[. ]$/.test(basename(path))) {
    throw Error('Use an absolute path to a new output directory.');
  }
  await existing(dirname(path));
  try { await lstat(path); }
  catch (e) { if (e.code === 'ENOENT') return; throw e; }
  throw Error('Output exists. Choose a new directory.');
}

export function runProcess(program, args, cwd, env, timeoutMs, signal) {
  signal?.throwIfAborted();
  return new Promise((accept, reject) => {
    const child = spawn(program, args, { cwd, env, windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] });
    let log = '', failure;
    const collect = data => { log = (log + data.toString()).slice(-8192); };
    child.stdout.on('data', collect);
    child.stderr.on('data', collect);
    function stop(message) {
      failure ??= Error(message);
      child.kill('SIGKILL');
    }
    const abort = () => stop('Cancelled');
    signal?.addEventListener('abort', abort, { once: true });
    const timer = setTimeout(() => stop('Timed out'), timeoutMs);
    child.on('error', e => { failure ??= e; });
    child.once('close', code => {
      clearTimeout(timer);
      signal?.removeEventListener('abort', abort);
      if (failure || code !== 0) {
        reject(Error((failure?.message ?? 'Blender exited ' + code) + '\n' + log));
      } else accept(log);
    });
  });
}

async function execute({ blender, cache, input, output, profile, signal, timeoutMs = 120000 }, convert) {
  if (!Number.isSafeInteger(timeoutMs) || timeoutMs < 1 || timeoutMs > 3600000) throw Error('Invalid timeout.');
  if (process.platform === 'win32') {
    const local = path => {
      if (typeof path !== 'string') return path;
      if (!/^[a-z]:[\\/]/i.test(path) || path.slice(2).includes(':') ||
          path.split(/[\\/]/).some(part => /^(con|prn|aux|nul|com[0-9]|lpt[0-9])(?:\.|$)/i.test(part))) {
        throw Error('Expected a local drive path.');
      }
      return path.replaceAll('/', '\\');
    };
    [blender, cache, input, output] = [blender, cache, input, output].map(local);
  }
  try { await existing(blender, true); } catch { throw Error(setup); }
  await existing(cache);
  if (convert) {
    if (!['static', 'rigid', 'combined'].includes(profile)) throw Error('Unknown profile.');
    await vacant(output);
    await existing(input, true);
    if (!/\.gl(?:b|tf)$/i.test(input)) throw Error('Expected GLB or glTF.');
  }
  const scratch = await mkdtemp(join(cache, 'converter-'));
  let stage;
  try {
    stage = await mkdtemp(join(convert ? dirname(output) : scratch, '.fbx-'));
    const env = {};
    for (const key of ['SystemRoot', 'WINDIR', 'PATH', 'LANG', 'LC_ALL']) {
      if (process.env[key]) env[key] = process.env[key];
    }
    for (const key of ['TEMP', 'TMP', 'TMPDIR', 'XDG_CACHE_HOME', 'APPDATA', 'LOCALAPPDATA',
      'USERPROFILE', 'HOME', 'CUDA_CACHE_PATH', 'MESA_SHADER_CACHE_DIR', 'BLENDER_USER_CACHE',
      'BLENDER_USER_CONFIG', 'BLENDER_USER_DATAFILES', 'BLENDER_USER_SCRIPTS', 'BLENDER_USER_EXTENSIONS']) {
      env[key] = scratch;
    }
    const args = ['-b', '--factory-startup', '--disable-autoexec', '--offline-mode',
      '--python-exit-code', '1', '-P', driver, '--', stage];
    if (convert) args.push(input, profile);
    const log = await runProcess(blender, args, stage, env, timeoutMs, signal)
      .catch(e => { throw Error(setup + '\n' + e.message); });
    for (const name of await readdir(stage)) await existing(join(stage, name), true);
    const info = JSON.parse(await readFile(join(stage, 'report.json'), 'utf8'));
    if (!/^5\.2\.6\b/.test(info.version) || !info.gltf || info.fbx?.length !== 6) {
      throw Error(setup);
    }
    if (convert) {
      const file = await open(join(stage, 'scene.fbx'), 'r');
      try {
        const header = Buffer.alloc(27);
        await file.read(header);
        if (!header.toString('latin1').startsWith('Kaydara FBX Binary  \0\x1a\0') ||
            (await file.stat()).size < 128 || info.profile !== profile || !info.result) {
          throw Error('Incomplete FBX output.');
        }
      } finally { await file.close(); }
      await vacant(output);
      signal?.throwIfAborted();
      await rename(stage, output);
      stage = undefined;
    }
    return { info, log };
  } finally {
    const remove = path => rm(path, { recursive: true, force: true, maxRetries: 4 });
    try { if (stage) await remove(stage); } finally { await remove(scratch); }
  }
}

export const probe = options => execute(options, false);
export const convert = options => execute(options, true);

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const [blender, cache, input, output, profile] = process.argv.slice(2);
  const controller = new AbortController();
  process.once('SIGINT', () => controller.abort());
  try {
    if (![4, 7].includes(process.argv.length)) throw Error('Usage: node index.mjs BLENDER CACHE [INPUT OUTPUT PROFILE]');
    const result = await (input ? convert : probe)({ blender, cache, input, output, profile, signal: controller.signal });
    console.log(JSON.stringify(result.info));
  } catch (e) {
    console.error(e.message);
    process.exitCode = 1;
  }
}
