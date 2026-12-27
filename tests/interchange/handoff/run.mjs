// Reproduce the example, or check a relocated copy without running the
// received design or page. All file names come from this program.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import {
  createConsumerReceipt, evaluateScene, prepareHandoff, verifyConsumerReceipt, verifyHandoff,
} from '../../../skills/build-html-3d/scripts/handoff.mjs';
import { destination } from '../../../skills/build-html-3d/scripts/export/files.mjs';
import { details, landmarks, renderInputs, source, textures } from './fixture.mjs';
import { render } from './render.mjs';
import { review } from './review.mjs';

const times = [0,1];
const views = ['fixed','oblique'];
const json = value => Buffer.from(JSON.stringify(value, null, 2) + '\n');
const sha = data => createHash('sha256').update(data).digest('hex');
const options = { details, textures, renderInputs };
const inputs = { details, renderInputs, textures: { byId: textures.byId,
  images: textures.images.map(image => ({ ...image, bytes: image.bytes.toString('base64') })) } };
const names = time => ['evaluated-' + time + '.json', 'scene-' + time + '.json',
  'scene-' + time + '.glb', 'scene-' + time + '.receipt.json'];

function build() {
  const files = new Map([['paddle.js', Buffer.from(source)], ['inputs.json', json(inputs)]]);
  const baseline = evaluateScene(source);
  assert.equal(baseline.asset.nodes.filter(n => n.mesh !== null).length, 9);
  assert(!Object.hasOwn(baseline.asset.idMap, 'graduations'));
  assert(!Object.hasOwn(baseline.asset.idMap, 'calibration'));
  const samples = times.map(time => {
    const evaluation = evaluateScene(source, { time, layers: ['dial'] });
    const finished = prepareHandoff(evaluation, options);
    const [base, asset, glb, receipt] = names(time);
    files.set(base, json(evaluation));
    files.set(asset, json(finished.asset));
    files.set(glb, finished.glb);
    files.set(receipt, json(finished.receipt));
    return { source, ...finished };
  });
  return complete(files, samples);
}

function complete(files, samples, read) {
  function put(name, data) {
    if (read) assert(read(name).equals(data), 'Stale or mixed example file ' + name);
    files.set(name, data);
  }
  const poses = samples.map((sample, i) => {
    const time = times[i];
    const { asset, evaluation, textures, renderInputs } = sample;
    assert.equal(evaluation.time, time);
    assert.deepEqual(evaluation.layers, ['dial']);
    assert.equal(asset.metresPerUnit, 0.01);
    assert(!Object.hasOwn(asset.idMap, 'calibration'));
    assert.equal(asset.nodes[asset.idMap.tip].parent, asset.idMap.hinge);
    const report = verifyHandoff(sample, { landmarks: landmarks(time) });
    assert.equal(report.counts.instances, 17);
    const images = {};
    for (const camera of views) {
      const png = render(asset, textures, renderInputs, camera);
      put(camera + '-' + time + '.png', png);
      images[camera] = png;
    }
    return { time, angle: i ? 44 : 16, report, views: images };
  });
  const html = review(poses);
  put('index.html', html);
  const receipt = 'consumer.receipt.json';
  if (read) {
    const data = read(receipt);
    verifyConsumerReceipt(JSON.parse(data), html, samples);
    files.set(receipt, data);
  } else put(receipt, json(createConsumerReceipt(html, samples)));
  const report = {
    poses: poses.map(({ time, angle, report }) => ({ time, angleDegrees: angle, ...report })),
    files: [...files].map(([name, data]) => ({ name, bytes: data.length, sha256: sha(data) })),
  };
  put('report.json', json(report));
  return files;
}

function verify(root) {
  if (fs.realpathSync(root) !== root || !fs.lstatSync(root).isDirectory())
    throw Error('Expected a real example directory');
  function read(name) {
    const file = join(root,name), info = fs.lstatSync(file);
    if (!info.isFile() || info.nlink !== 1) throw Error('Expected regular file ' + name);
    return fs.readFileSync(file);
  }
  const files = new Map();
  function take(name) {
    const data = read(name);
    files.set(name, data);
    return data;
  }
  assert(take('paddle.js').equals(Buffer.from(source)), 'Example source mismatch');
  const packaged = take('inputs.json');
  assert(packaged.equals(json(inputs)), 'Example details, textures or render inputs changed');
  const loaded = JSON.parse(packaged);
  for (const image of loaded.textures.images) image.bytes = Buffer.from(image.bytes, 'base64');
  const samples = times.map(time => {
    const [base, asset, glb, receipt] = names(time).map(take);
    return { source, ...loaded, evaluation: JSON.parse(base), asset: JSON.parse(asset),
      glb, receipt: JSON.parse(receipt) };
  });
  complete(files, samples, read);
  assert.deepEqual(fs.readdirSync(root).sort(), [...files.keys()].sort(), 'Unexpected example files');
  return sha(files.get('report.json'));
}

function publish(directory) {
  const root = destination(directory);
  const files = build();
  fs.mkdirSync(dirname(root), { recursive: true });
  const stage = fs.mkdtempSync(join(dirname(root), '.html3d-handoff-'));
  const created = [];
  try {
    for (const [name,data] of files) {
      const file = join(stage,name);
      const fd = fs.openSync(file, 'wx');
      created.push(file);
      try {
        fs.writeFileSync(fd, data);
      } finally {
        fs.closeSync(fd);
      }
    }
    const digest = verify(stage);
    destination(directory);
    fs.renameSync(stage,root);
    return digest;
  } catch (error) {
    for (const file of created) fs.unlinkSync(file);
    fs.rmdirSync(stage);
    throw error;
  }
}

const args = process.argv.slice(2);
const check = args[0] === '--verify';
if (args.length !== (check ? 2 : 1) || !args.at(-1)?.trim() || args.at(-1).startsWith('-'))
  throw Error('Usage: node tests/interchange/handoff/run.mjs [--verify] DIRECTORY');
const digest = check ? verify(resolve(args[1])) : publish(args[0]);
console.log('Verified two poses, four images, two GLBs and final HTML. SHA-256 of report.json', digest);
