// RGB8 truecolor, no color profile, palette, resampling or alpha conversion.
import { deflateSync } from 'node:zlib';

const table = Uint32Array.from({ length: 256 }, (_, i) => {
  for (let b = 0; b < 8; b++) i = (i >>> 1) ^ ((i & 1) ? 0xedb88320 : 0);
  return i;
});

export function chunk(name, payload) {
  const out = Buffer.alloc(12 + payload.length);
  out.writeUInt32BE(payload.length);
  out.write(name, 4);
  out.set(payload, 8);
  let crc = 0xffffffff;
  for (let i = 4; i < out.length - 4; i++) crc = table[(crc ^ out[i]) & 255] ^ (crc >>> 8);
  out.writeUInt32BE(~crc >>> 0, out.length - 4);
  return out;
}

export function png(width, height, rgb) {
  if (![width, height].every(x => Number.isInteger(x) && x > 0 && x <= 16384) ||
      rgb.length !== width * height * 3) throw Error('Invalid RGB dimensions');
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width);
  header.writeUInt32BE(height, 4);
  header.set([8, 2], 8);
  const stride = width * 3;
  const rows = Buffer.alloc(height * (stride + 1));
  for (let y = 0; y < height; y++)
    rows.set(rgb.subarray(y * stride, (y + 1) * stride), y * (stride + 1) + 1);
  return Buffer.concat([Buffer.from('89504e470d0a1a0a', 'hex'), chunk('IHDR', header),
    chunk('IDAT', deflateSync(rows)), chunk('IEND', Buffer.alloc(0))]);
}
