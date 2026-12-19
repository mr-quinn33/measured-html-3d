// The only public bytes are regenerated from pixels. Never copy image metadata.
import { createHash } from 'node:crypto';
import { inflateSync, deflateSync } from 'node:zlib';
import { chunk } from '../../scripts/export/png.mjs';
import { portableMaterial } from '../../scripts/export/material.mjs';

const signature = Buffer.from('89504e470d0a1a0a', 'hex');
const limit = 4096 * 4096;

function pixels(width, height) {
  if (![width, height].every(n => Number.isInteger(n) && n > 0 && n <= 16384)
      || width * height > limit) throw Error('Texture dimensions exceed limits');
  return width * height;
}
function plane(data, size) {
  if (!(data instanceof Uint8Array) || data.length !== size) throw Error('Invalid texture data');
}
export function packORM({ width, height, occlusion, roughness, metallic }) {
  const n = pixels(width, height);
  for (const data of [occlusion, roughness, metallic]) plane(data, n);
  const rgba = new Uint8Array(n * 4);
  for (let i = 0; i < n; i++) {
    rgba[i*4] = occlusion[i];
    rgba[i*4+1] = roughness[i];
    rgba[i*4+2] = metallic[i];
    rgba[i*4+3] = 255;
  }
  return { width, height, rgba, colorSpace: 'linear' };
}

export function rgbaPNG(width, height, rgba) {
  plane(rgba, pixels(width, height) * 4);
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width);
  header.writeUInt32BE(height, 4);
  header.set([8, 6], 8);
  const stride = width * 4;
  const rows = Buffer.alloc(height * (stride + 1));
  for (let y = 0; y < height; y++) {
    rows.set(rgba.subarray(y * stride, (y + 1) * stride), y * (stride + 1) + 1);
  }
  return Buffer.concat([signature, chunk('IHDR', header),
    chunk('IDAT', deflateSync(rows)), chunk('IEND', Buffer.alloc(0))]);
}

function predict(filter, left, up, corner) {
  if (filter === 0) return 0;
  if (filter === 1) return left;
  if (filter === 2) return up;
  if (filter === 3) return (left + up) >> 1;
  if (filter !== 4) throw Error('Invalid PNG filter');
  const a = Math.abs(up - corner), b = Math.abs(left - corner);
  const c = Math.abs(left + up - 2 * corner);
  return a <= b && a <= c ? left : b <= c ? up : corner;
}

// Accept non-interlaced RGB8/RGBA8. The material's declared interpretation wins.
// Reject transparency keys, animation and embedded profiles we cannot reproduce.
function decodePNG(bytes, colorSpace) {
  if (!(bytes instanceof Uint8Array) || bytes.length > 128 * 1024 * 1024) throw Error('Invalid PNG');
  const data = Buffer.from(bytes);
  if (!signature.equals(data.subarray(0, 8))) throw Error('Expected PNG source');
  let width, height, channels, ended = false;
  const compressed = [];
  for (let p = 8; p < data.length;) {
    const n = data.readUInt32BE(p);
    const type = data.toString('latin1', p+4, p+8);
    const body = data.subarray(p+8, p+8+n);
    if (ended || p+n+12 > data.length || !/^[A-Za-z]{4}$/.test(type)
        || !chunk(type, body).equals(data.subarray(p, p+n+12))) throw Error('Invalid PNG chunk');
    if (type === 'IHDR' && p === 8 && n === 13) {
      width = body.readUInt32BE();
      height = body.readUInt32BE(4);
      pixels(width, height);
      channels = body[9] === 6 ? 4 : 3;
      if (body[8] !== 8 || ![2, 6].includes(body[9]) || body[10] || body[11] || body[12])
        throw Error('Expected non-interlaced RGB8 or RGBA8 PNG');
    } else if (!width) throw Error('Missing PNG header');
    else if (type === 'IDAT') compressed.push(body);
    else if (type === 'IEND' && !n) ended = true;
    else if (type === 'sRGB' && colorSpace !== 'srgb') throw Error('PNG colorSpace mismatch');
    else if (/^[A-Z]/.test(type) || ['tRNS','acTL','iCCP'].includes(type))
      throw Error('Unsupported PNG chunk');
    p += n+12;
  }
  if (!ended) throw Error('Incomplete PNG');
  const stride = width * channels;
  const size = height * (stride + 1);
  const rows = inflateSync(Buffer.concat(compressed), { maxOutputLength: size });
  if (rows.length !== size) throw Error('Invalid PNG scanlines');
  const rgba = new Uint8Array(width * height * 4).fill(255);
  for (let y = 0, j = 0; y < height; y++) {
    const start = y * (stride + 1);
    for (let x = 0; x < stride; x++) {
      const i = start + 1 + x;
      const left = x >= channels ? rows[i-channels] : 0;
      const up = y ? rows[i-stride-1] : 0;
      const corner = y && x >= channels ? rows[i-stride-1-channels] : 0;
      rows[i] += predict(rows[start], left, up, corner);
      rgba[j++] = rows[i];
      if (channels === 3 && j % 4 === 3) j++;
    }
  }
  return { width, height, rgba };
}

// Include unbound maps too, for editable individual channels. The writer can
// select only referenced resources for a compact container.
export function packageTextures(materials, sources = {}, {
  maxBytes = 128 * 1024 * 1024, maxPixels = 4 * limit,
} = {}) {
  if (![maxBytes, maxPixels].every(n => Number.isSafeInteger(n) && n >= 0))
    throw Error('Invalid texture budget');
  const normalized = materials.map(portableMaterial);
  const images = [], content = new Map(), names = new Set();
  const byId = Object.create(null);
  let byteLength = 0, count = 0;
  for (const mat of normalized) {
    for (const { id, colorSpace } of Object.values(mat.textures)) {
      if (!Object.hasOwn(sources, id)) throw Error('Missing texture source');
      if (sources[id]?.colorSpace !== colorSpace) throw Error('Texture colorSpace mismatch');
    }
  }
  for (const [id, source] of Object.entries(sources)) {
    if (!/^[a-z0-9][a-z0-9_.-]{0,119}$/i.test(id) || id.endsWith('.'))
      throw Error('Invalid texture id');
    if (names.has(id.toLowerCase())) throw Error('Texture filename collision');
    names.add(id.toLowerCase());
    const { colorSpace, bytes: original } = source;
    if (!['srgb','linear'].includes(colorSpace)) throw Error('Invalid texture colorSpace');
    const existing = original !== undefined;
    const keys = existing ? ['colorSpace','bytes'] : ['colorSpace','width','height','rgba'];
    if (Object.keys(source).some(k => !keys.includes(k))) throw Error('Unexpected texture source field');
    const { width, height, rgba } = existing ? decodePNG(original, colorSpace) : source;
    const bytes = rgbaPNG(width, height, rgba);
    const sha256 = createHash('sha256').update(bytes).digest('hex');
    const key = colorSpace + ':' + sha256;
    if (!content.has(key)) {
      byteLength += bytes.length;
      count += width * height;
      if (byteLength > maxBytes || count > maxPixels) throw Error('Texture budget exceeded');
      const uri = 'textures/map-' + id + '.png';
      content.set(key, images.length);
      images.push({ id, uri, bytes, mimeType: 'image/png', width, height, colorSpace, sha256,
        provenance: existing ? 'decoded-png' : 'generated-rgba' });
    }
    byId[id] = content.get(key);
  }
  return { images, byId, materials: normalized, byteLength, pixels: count };
}
