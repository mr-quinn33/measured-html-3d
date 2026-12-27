import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import test from 'node:test';
import {
  evaluateScene, prepareHandoff, verifyHandoff, createConsumerReceipt, verifyConsumerReceipt,
} from '../../skills/build-html-3d/scripts/handoff.mjs';
import { source, details, textures, renderInputs, landmarks } from '../interchange/handoff/fixture.mjs';

const json = value => JSON.parse(JSON.stringify(value));
const sha = value => createHash('sha256').update(value).digest('hex');
const page = Buffer.from('<!doctype html><title>Two poses</title>');
const samples = [0,1].map(time => {
  const evaluation = evaluateScene(source, { time, layers: ['dial'] });
  return { source, ...prepareHandoff(evaluation, { details, textures, renderInputs }) };
});
const [first, second] = samples;

test('checked base, finished asset, maps, render-only parameters and GLB have separate identities', () => {
  const { evaluation, receipt, asset, glb } = first;
  assert.equal(receipt.sourceSha256, sha(source));
  assert.equal(receipt.glb.sha256, sha(glb));
  assert.equal(receipt.glb.bytes, glb.length);
  assert.equal(receipt.parts.at(-1).id, 'tip');
  assert.deepEqual(receipt.layers, ['dial']);
  assert.deepEqual(receipt.cameras.map(c => c.name), ['fixed', 'oblique']);
  assert.deepEqual(receipt.checks, evaluation.checks.passed);
  assert.equal(receipt.metresPerUnit, 0.01);
  assert.equal(asset.nodes.length, evaluation.asset.nodes.length + 1);
  assert.ok(!Object.hasOwn(evaluation.asset.idMap, 'tip'));
  assert.ok(!Object.hasOwn(asset.idMap, 'calibration'));
  assert.throws(() => { evaluation.asset.nodes[0].local[0] = 0; }, TypeError);
  assert.throws(() => { asset.nodes.at(-1).materials[0] = 0; }, TypeError);
  assert.throws(() => prepareHandoff(json(evaluation)), /original checked/);
  assert.throws(() => prepareHandoff(evaluation, { unexpected: true }), /option/);
  const repeat = prepareHandoff(evaluation, { details, textures, renderInputs });
  assert.deepEqual(repeat.receipt, receipt);
  assert.deepEqual(repeat.glb, glb);
  assert.notStrictEqual(repeat.textures.images[0].bytes, textures.images[0].bytes);
  const relit = prepareHandoff(evaluation, { details, textures, renderInputs: { ...renderInputs, ambient: 0.6 } });
  assert.equal(relit.receipt.assetSha256, receipt.assetSha256);
  assert.deepEqual(relit.glb, glb);
  assert.notEqual(relit.receipt.renderInputsSha256, receipt.renderInputsSha256);
  assert.throws(() => verifyHandoff({ ...first, renderInputs: relit.renderInputs }), /renderInputs/);
});

test('portable readback accepts detached JSON and byte arrays without executing the design', () => {
  const { evaluation, asset, receipt, details, renderInputs, textures, glb } = first;
  const input = { source, ...json({ evaluation, asset, receipt, details, renderInputs }),
    glb: new Uint8Array(glb), textures: structuredClone(textures) };
  input.renderInputs = Object.fromEntries(Object.entries(input.renderInputs).reverse());
  const report = verifyHandoff(input, { landmarks: landmarks(0) });
  assert.equal(report.views.length, 2);
  assert.equal(report.counts.instances, 17);
  assert.ok(report.errors.pixels <= report.tolerances.pixels);
  for (const key of Object.keys(input)) {
    const incomplete = { ...input };
    delete incomplete[key];
    assert.throws(() => verifyHandoff(incomplete), new RegExp('Missing handoff input: ' + key));
  }
  assert.throws(() => verifyHandoff({ ...input, source: source + ' ' }), /Source receipt/);
  assert.throws(() => verifyHandoff({ ...input, receipt: { ...receipt, version: 2 } }), /receipt v1/);
  assert.throws(() => verifyHandoff({ ...input, receipt: { ...receipt, extra: true } }), /Unexpected/);
  assert.throws(() => verifyHandoff({ ...input, receipt: { ...receipt, toolSha256: '0'.repeat(64) } }), /tool/);
});

test('a base receipt cannot certify a later detail, a different time or unselected geometry', () => {
  const bare = { source, ...prepareHandoff(first.evaluation) };
  const hidden = { source, ...prepareHandoff(evaluateScene(source), { details, textures, renderInputs }) };
  assert.equal(verifyHandoff(hidden).counts.instances, 10);
  assert.equal(verifyHandoff(bare).counts.instances, 16);
  for (const other of [bare, hidden, second]) {
    assert.throws(() => verifyHandoff({ ...first, receipt: other.receipt }), /Stale or mixed/);
    assert.throws(() => verifyHandoff({ ...first, asset: other.asset }), /assetSha256/);
    assert.throws(() => verifyHandoff({ ...first, glb: other.glb }), /glb/);
    assert.throws(() => verifyHandoff({ ...first, glb: other.glb,
      receipt: { ...first.receipt, glb: other.receipt.glb } }), /mismatch|node|transform/);
  }
  const edits = json(details);
  edits[0].local[12]++;
  assert.throws(() => verifyHandoff({ ...first, details: edits }), /detailInputs/);
  const moved = prepareHandoff(first.evaluation, { details: edits, textures, renderInputs });
  // Even a matching pair of substituted output files cannot explain the original local fitting.
  assert.throws(() => verifyHandoff({ ...first, ...moved, details, receipt: {
    ...moved.receipt, detailInputsSha256: first.receipt.detailInputsSha256,
  } }), /Finished asset/);
  const changed = Buffer.from(first.glb);
  changed[changed.length - 1] ^= 1;
  assert.throws(() => verifyHandoff({ ...first, glb: changed }), /glb/);
});

test('reject stale image bytes, swapped bindings, lossy JSON and camera drift', () => {
  const tampered = structuredClone(first.textures);
  tampered.images[0].bytes[40] ^= 1;
  assert.throws(() => verifyHandoff({ ...first, textures: tampered }), /texture/);
  const swapped = structuredClone(textures);
  swapped.byId.normal = swapped.byId.orm;
  assert.throws(() => prepareHandoff(first.evaluation, { details, textures: swapped }), /texture/);
  for (const bad of [NaN, Infinity, undefined, () => 1, new Date(), Array(2), new Map()])
    assert.throws(() => prepareHandoff(first.evaluation, { renderInputs: { bad } }), /JSON/);
  assert.throws(() => prepareHandoff(first.evaluation, { renderInputs: { width: 480 } }), /viewport/);
  const changed = json(first.evaluation);
  changed.asset.cameras[0].local[12] += 2;
  assert.throws(() => verifyHandoff({ ...first, evaluation: changed }), /evaluationSha256/);
});

test('consumer receipt binds final bytes and ordered verified samples, independent of the base audit', () => {
  const consumer = json(createConsumerReceipt(page, samples));
  assert.equal(consumer.html.sha256, sha(page));
  assert.equal(verifyConsumerReceipt(consumer, page.toString(), samples), consumer);
  assert.throws(() => verifyConsumerReceipt(consumer, page + ' ', samples), /html/);
  assert.throws(() => verifyConsumerReceipt(consumer, page, [second, first]), /scenes/);
  assert.throws(() => verifyConsumerReceipt(consumer, page, [first]), /scenes/);
  assert.throws(() => verifyConsumerReceipt(first.receipt, page, [first]), /measured-html/);
  assert.throws(() => createConsumerReceipt(page, []), /handoff/);
  assert.throws(() => createConsumerReceipt(page, [{ ...second, source: source + ' ' }]), /Source receipt/);
  assert.throws(() => createConsumerReceipt(page, [{ ...first, glb: second.glb }]), /glb/);
});
