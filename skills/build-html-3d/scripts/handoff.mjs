// Optional Node interface for a checked, frozen scene. The viewer and CLI
// never import this module. Treat every design as executable code.
import { readFileSync } from 'node:fs';
import { digest, tools } from './source.mjs';
import { evaluateScene as evaluate, attachDetail, attachDetails } from './export/evaluate.mjs';
import { validateAsset } from './export/asset.mjs';
import { writeAsset } from './export/gltf/index.mjs';
import { verifySceneGLB } from './export/verify-scene.mjs';

export { attachDetail, verifySceneGLB };
export { packageTextures, packORM } from '../exporters/textures/index.mjs';
export { portableMaterial } from './export/material.mjs';
export { splitCorners } from './export/uv.mjs';
export { generateTangents } from './export/tangents.mjs';

// Same node indices and right-handed Z-up units as asset v1. The glTF
// conversion belongs to writeAsset alone, never to a local attachment.
export function worldMatrices(asset) {
  const frames = [];
  for (const { local, parent } of validateAsset(asset).nodes)
    frames.push(parent === null ? local.slice() : [...tools.M.multiply(frames[parent], local)]);
  return frames;
}

export function transformPoint(matrix, point) {
  return [...tools.M.transform(matrix, point)];
}

// Only a live, checked evaluation can issue a new receipt. Previously issued
// receipts can be verified from detached data without executing any design.
const checked = new WeakSet();

function freeze(value) {
  if (value && typeof value === 'object' && !ArrayBuffer.isView(value) && !Object.isFrozen(value)) {
    Object.freeze(value);
    for (const child of Object.values(value)) freeze(child);
  }
  return value;
}

export function evaluateScene(source, options) {
  const evaluation = freeze(evaluate(source, options));
  checked.add(evaluation);
  return evaluation;
}

// JSON object order is immaterial. Reject values which would disappear or
// change silently in JSON. The record and all its inputs can be relocated.
function encode(value) {
  if (value === null || typeof value === 'boolean' || typeof value === 'string' ||
      Number.isFinite(value)) return JSON.stringify(value);
  if (Array.isArray(value)) {
    if (Object.keys(value).length !== value.length) throw Error('Expected a dense JSON array');
    return '[' + Array.from(value, encode).join(',') + ']';
  }
  if (!value || typeof value !== 'object' ||
      ![null, Object.prototype].includes(Object.getPrototypeOf(value)) ||
      Reflect.ownKeys(value).length !== Object.keys(value).length)
    throw Error('Expected plain JSON with finite numbers');
  return '{' + Object.keys(value).sort().map(k => JSON.stringify(k) + ':' + encode(value[k])).join(',') + '}';
}

const hash = value => digest(encode(value));
function bytes(data, label) {
  if (!(data instanceof Uint8Array) || !data.length) throw Error('Expected ' + label + ' bytes');
  return { bytes: data.length, sha256: digest(data) };
}

// Identify executable inputs even in a copied skill without Git or a package
// manifest. A distribution's sourceRevision is a separate owner assertion.
const toolSha256 = hash([
  'handoff.mjs', 'source.mjs', '../exporters/textures/index.mjs',
  ...['math','geometry','visibility','scene'].map(name => '../assets/viewer/' + name + '.js'),
  ...['asset','clips','evaluate','material','png','reader','tangents','uv','verify-scene',
    'gltf/index','gltf/materials','gltf/binary'].map(name => 'export/' + name + '.mjs'),
].map(path => [path, digest(readFileSync(new URL(path, import.meta.url)))]));

function textureRecord({ images, byId }) {
  const files = images.map(({ bytes: png, ...info }, i) => {
    const file = bytes(png, 'PNG');
    if (info.sha256 !== file.sha256 || info.mimeType !== 'image/png' ||
        !Object.hasOwn(byId, info.id) || byId[info.id] !== i ||
        !['srgb', 'linear'].includes(info.colorSpace) ||
        !Buffer.from(png.subarray(0,8)).equals(Buffer.from('89504e470d0a1a0a','hex')) ||
        png.length < 24 || Buffer.from(png.subarray(16,20)).readUInt32BE() !== info.width ||
        Buffer.from(png.subarray(20,24)).readUInt32BE() !== info.height)
      throw Error('Stale or invalid packaged texture ' + info.id);
    return { ...info, ...file };
  });
  for (const index of Object.values(byId))
    if (!Number.isInteger(index) || index < 0 || index >= files.length) throw Error('Bad texture index');
  return { images: files, byId };
}

function record({ evaluation, details, asset, textures, renderInputs, glb }) {
  const { sourceSha256, layers, time, viewport, checks, losses } = evaluation;
  const { metresPerUnit, cameras, nodes, materials } = asset;
  if (!renderInputs || Array.isArray(renderInputs) || typeof renderInputs !== 'object')
    throw Error('Expected a render input record');
  for (const key of ['width', 'height'])
    if (Object.hasOwn(renderInputs, key) && renderInputs[key] !== viewport[key])
      throw Error('Render inputs disagree with calibrated viewport ' + key);
  const parts = nodes.map(({id,parent,mesh,materials}) =>
    ({ id, parent: parent === null ? null : nodes[parent].id, mesh, materials }));
  return {
    kind: 'measured-scene', version: 1, toolSha256, sourceSha256,
    evaluationSha256: hash(evaluation), layers, time, viewport, checks: checks.passed,
    detailInputsSha256: hash(details), details: details.map(({id,parent}) => ({id,parent})),
    assetSha256: hash(asset), metresPerUnit, cameras, parts, materialsSha256: hash(materials),
    textures: textureRecord(textures), renderInputsSha256: hash(renderInputs), glb: bytes(glb, 'GLB'),
    losses: [...new Set([...losses, ...materials.flatMap(m => m.losses)])],
  };
}

function compare(actual, expected) {
  if (actual?.kind !== expected.kind || actual?.version !== 1)
    throw Error('Expected ' + expected.kind + ' receipt v1');
  for (const key of Object.keys(expected)) {
    if (!Object.hasOwn(actual, key) || encode(actual[key]) !== encode(expected[key]))
      throw Error('Stale or mixed ' + expected.kind + ' receipt: ' + key);
  }
  if (Object.keys(actual).length !== Object.keys(expected).length)
    throw Error('Unexpected receipt field');
}

export function prepareHandoff(evaluation, options = {}) {
  if (!checked.has(evaluation)) throw Error('Expected an original checked evaluation from evaluateScene');
  if (!options || Object.getPrototypeOf(options) !== Object.prototype ||
      Object.keys(options).some(k => !['details','textures','renderInputs'].includes(k)))
    throw Error('Unknown handoff option');
  const { details = [], textures = { images: [], byId: {} }, renderInputs = {} } = options;
  // Reject lossy serialization before copying external input. Read materials
  // only from the finished asset, never from the packaging helper's table.
  encode([details, renderInputs]);
  const inputs = structuredClone({ details, renderInputs });
  const maps = { byId: structuredClone(textures.byId), images: textures.images.map(image =>
    ({ ...image, bytes: Buffer.from(image.bytes) })) };
  const asset = freeze(attachDetails(evaluation.asset, inputs.details));
  const glb = writeAsset(asset, { textures: maps }).files['scene.glb'];
  const result = { evaluation, ...inputs, asset, textures: maps, glb };
  verifySceneGLB({ asset, textures: maps, glb, ...evaluation.viewport });
  return freeze({ ...result, receipt: record(result) });
}

// No design execution or GLB rewrite on readback. Compare against a trusted
// receipt and reconstruct only the declared local additions to the base.
export function verifyHandoff(input, { landmarks = [] } = {}) {
  for (const key of ['source','receipt','evaluation','details','asset','textures','renderInputs','glb'])
    if (!input || !Object.hasOwn(input, key) || input[key] == null)
      throw Error('Missing handoff input: ' + key);
  const { source, receipt, evaluation, details, asset, textures, glb } = input;
  if (typeof source !== 'string' || digest(source) !== evaluation?.sourceSha256 ||
      evaluation.sourceSha256 !== receipt?.sourceSha256) throw Error('Source receipt mismatch');
  validateAsset(asset);
  compare(receipt, record(input));
  if (hash(attachDetails(evaluation.asset, details)) !== receipt.assetSha256)
    throw Error('Finished asset differs from evaluated scene and local details');
  return verifySceneGLB({ asset, textures, glb, ...evaluation.viewport, landmarks });
}

// One final HTML page may show several poses. Require the complete inputs,
// not just the producer's record, and bind the exact ordered set of poses.
export function createConsumerReceipt(html, handoffs) {
  if (!Array.isArray(handoffs) || !handoffs.length) throw Error('Expected at least one handoff');
  const scenes = Array.from(handoffs, input => {
    verifyHandoff(input);
    return hash(input.receipt);
  });
  const page = typeof html === 'string' ? Buffer.from(html) : html;
  return freeze({ kind: 'measured-html', version: 1, scenes, html: bytes(page, 'HTML') });
}

export function verifyConsumerReceipt(receipt, html, handoffs) {
  compare(receipt, createConsumerReceipt(html, handoffs));
  return receipt;
}
