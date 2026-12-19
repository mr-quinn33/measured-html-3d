// Standalone reader for the 8-bit RGB/RGBA subset used by the exported files.
import { inflateSync } from 'node:zlib';
import assert from 'node:assert/strict';

export function pixels(file, width, height, channels = 3) {
  assert.equal(file.readUInt32BE(0), 0x89504e47);
  assert.equal(file.readUInt32BE(16), width);
  assert.equal(file.readUInt32BE(20), height);
  assert.deepEqual([...file.subarray(24, 29)], [8, channels === 3 ? 2 : 6, 0, 0, 0]);
  const chunks = [];
  for (let offset = 8; offset < file.length;) {
    const end = offset + 8 + file.readUInt32BE(offset);
    if (file.toString('ascii', offset + 4, offset + 8) === 'IDAT')
      chunks.push(file.subarray(offset + 8, end));
    offset = end + 4;
  }
  const stride = width * channels;
  const data = inflateSync(Buffer.concat(chunks));
  assert.equal(data.length, (stride + 1) * height);
  const out = Buffer.alloc(stride * height);
  let src = 0, dst = 0;
  for (let y = 0; y < height; y++) {
    const filter = data[src++];
    assert.ok(filter <= 4);
    for (let x = 0; x < stride; x++) {
      const left = x < channels ? 0 : out[dst - channels];
      const up = y ? out[dst - stride] : 0;
      const cross = y && x >= channels ? out[dst - stride - channels] : 0;
      let base = 0;
      if (filter === 1) base = left;
      if (filter === 2) base = up;
      if (filter === 3) base = (left + up) >> 1;
      if (filter === 4) {
        const a = Math.abs(up - cross), b = Math.abs(left - cross);
        const c = Math.abs(left + up - 2 * cross);
        base = a <= b && a <= c ? left : b <= c ? up : cross;
      }
      out[dst++] = data[src++] + base;
    }
  }
  return out;
}
