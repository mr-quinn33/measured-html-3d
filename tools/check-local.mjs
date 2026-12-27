// Offline checkout checks. Child output may contain private paths or entire scene bodies.
// Report only fixed job names and status. Re-run a failed job directly for local diagnosis.
import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const cwd = fileURLToPath(new URL('../', import.meta.url));
const windows = process.platform === 'win32';
const controller = new AbortController();
for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => controller.abort());

function run(args, signal = controller.signal, timeout = 120000) {
  if (signal.aborted) return Promise.resolve('cancelled');
  return new Promise(resolve => {
    const child = spawn(process.execPath, args, {
      cwd, stdio: 'ignore', windowsHide: true, detached: !windows
    });
    let reason;
    function stop(status) {
      if (reason || !child.pid || child.exitCode !== null) return;
      reason = status;
      if (windows) {
        const result = spawnSync(join(process.env.SystemRoot, 'System32', 'taskkill.exe'),
          ['/PID', String(child.pid), '/T', '/F'], { stdio: 'ignore', windowsHide: true, timeout: 5000 });
        if (result.status !== 0) child.kill('SIGKILL');
      } else {
        try {
          process.kill(-child.pid, 'SIGKILL');
        } catch {
          child.kill('SIGKILL');
        }
      }
    }
    const cancel = () => stop('cancelled');
    const timer = setTimeout(() => stop('timeout'), timeout);
    signal.addEventListener('abort', cancel, { once: true });
    child.on('error', () => { reason ||= 'launch error'; });
    child.once('close', code => {
      clearTimeout(timer);
      signal.removeEventListener('abort', cancel);
      resolve(reason || (code === 0 ? 'pass' : 'exit ' + code));
    });
  });
}

async function pool(queue, check) {
  async function worker() {
    while (queue.length && !controller.signal.aborted) await check(queue.shift());
  }
  await Promise.all([worker(), worker()]);
}

if (process.argv.includes('--self-test')) {
  assert.equal(await run(['tools/check-generated.mjs', '--self-test']), 'pass');
  assert.equal(await run(['-e', 'console.error("hidden"); process.exit(7)']), 'exit 7');
  const idle = ['-e', 'setInterval(() => {}, 1000)'];
  assert.equal(await run(idle, controller.signal, 200), 'timeout');
  const test = new AbortController();
  const pending = run(idle, test.signal);
  setTimeout(() => test.abort(), 200);
  assert.equal(await pending, 'cancelled');
  assert.equal(await run(idle, test.signal), 'cancelled');
  let active = 0, peak = 0;
  await pool([1, 2, 3], async () => {
    peak = Math.max(peak, ++active);
    await Promise.resolve();
    active--;
  });
  assert.equal(peak, 2);
  console.log('Passed negative fixtures, failure status, timeout, cancellation and two-job limit');
} else {
  const jobs = [
    ['dependencies', 'tools/check-dependencies.mjs'],
    ['style', 'tools/check-style.mjs'],
    ['generated', 'tools/check-generated.mjs'],
    ['provenance', 'docs/provenance/audit.mjs'],
    ['unit', '--test', 'tests/math.test.mjs'],
    ['pipeline', '--test', 'tests/pipeline.test.mjs'],
    ['baseline', 'tests/baseline/check.mjs'],
    ['handoff', '--test', '--test-concurrency=2',
      'tests/handoff/evaluate.test.mjs',
      'tests/handoff/receipts.test.mjs',
      'tests/handoff/verify.test.mjs',
      'tests/handoff/files.test.mjs',
      'tests/interchange/handoff/example.test.mjs',
    ],
    ['portable', '--test',
      'contracts/asset-v1/asset.test.mjs',
      'contracts/material-v1/material.test.mjs',
      'tests/interchange/reader/reader.test.mjs',
      'tests/uv/uv.test.mjs',
      'tests/work/12-ATLAS/atlas.test.mjs',
      'tests/work/12-BAKE/bake.test.mjs',
      'tests/work/12-CLIP/clip.test.mjs',
      'tests/work/12-GATE/asset-cli.test.mjs',
      'tests/work/12-PACK/pack.test.mjs',
      'tests/work/12-TANGENT/check.mjs',
      'tests/work/12-TEX/textures.test.mjs',
      'tests/work/12-WRITE/check.mjs',
    ],
    ['registered', '--test',
      'contracts/export-v1/example.test.mjs',
      'tests/fixtures/measure/measure.test.mjs',
      'tests/work/shared/check.mjs',
      'tests/work/11-CLI/cli.test.mjs',
      'tests/work/11-DEPTH/check.mjs',
      'tests/work/11-DOCTOR/check.mjs',
      'tests/work/11-FILES/files.test.mjs',
      'tests/work/11-LINES/check.mjs',
      'tests/work/11-MASK/masks.test.mjs',
      'tests/work/11-POSE/pose.test.mjs',
      'tests/work/11-VIEW/check.mjs',
    ]
  ];
  console.log(process.version, process.platform, process.arch);
  if (!process.env.HTML3D_VALIDATOR) {
    console.log('External GLB validator unavailable. Internal GLB checks only.');
    if (process.argv.includes('--require-validator')) process.exitCode = 1;
  } else {
    console.log('External GLB validator requested in pipeline');
  }
  await pool(jobs, async ([name, ...args]) => {
    const result = await run(args);
    console.log(name, result);
    if (result !== 'pass') {
      process.exitCode = 1;
      console.error('Reproduce locally with node', ...args);
    }
  });
}
if (controller.signal.aborted) process.exitCode = 130;
