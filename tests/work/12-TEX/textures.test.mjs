import test from 'node:test';
import assert from 'node:assert/strict';
import { inflateSync, deflateSync } from 'node:zlib';
import { packORM, packageTextures, rgbaPNG } from '../../../skills/build-html-3d/exporters/textures/index.mjs';
import { chunk, png } from '../../../skills/build-html-3d/scripts/export/png.mjs';

const plane = (...bytes) => Uint8Array.from(bytes);
const paint = { width: 2, height: 1, rgba: plane(1,2,3,0,200,250,255,117), colorSpace: 'srgb' };
const orm = packORM({ width: 2, height: 1, occlusion: plane(7,27), roughness: plane(13,33),
  metallic: plane(99,109) });
const material = { textures: {
  baseColor: { id: 'paint', sampler: { wrapS: 33071 }, texCoord: 1 },
  occlusion: { id: 'orm' }, metallicRoughness: { id: 'orm' },
  emissive: { id: 'alias', sampler: { magFilter: 9728 } },
}};
function raw({bytes}) {
  assert.equal(bytes[25],6);
  return [...inflateSync(bytes.subarray(41,-16))];
}

test('deduplicate pixels by interpretation, preserve alpha, ORM and independent samplers', () => {
  const alias = { bytes: rgbaPNG(2,1,paint.rgba), colorSpace: 'srgb' };
  const sources = { paint, orm, alias, raw: { ...paint, colorSpace: 'linear' } };
  const pack = packageTextures([material], sources);
  assert.deepEqual(pack,packageTextures([material],sources));
  const { images, byId, materials, pixels, byteLength } = pack;
  assert.equal(images.length,3);
  assert.equal(byId.alias,byId.paint);
  assert.notEqual(byId.alias,byId.raw);
  assert.deepEqual(raw(images[byId.paint]),[0,...paint.rgba]);
  assert.deepEqual(raw(images[byId.orm]),[0,7,13,99,255,27,33,109,255]);
  assert.equal(images[byId.orm].uri,'textures/map-orm.png');
  assert.equal(materials[0].textures.baseColor.sampler.wrapS,33071);
  assert.equal(materials[0].textures.baseColor.texCoord,1);
  assert.equal(materials[0].textures.emissive.sampler.magFilter,9728);
  assert.equal(pixels,6);
  assert.equal(byteLength,images.reduce((n,x) => n+x.bytes.length,0));
});

test('recover filtered existing PNGs and remove metadata before export', () => {
  const rgb = png(1,1,plane(90,80,70));
  const text = chunk('tEXt',Buffer.from('Location\0internal-project'));
  const bytes = Buffer.concat([rgb.subarray(0,33), text, rgb.subarray(33)]);
  const { images } = packageTextures([], { map: { bytes, colorSpace:'linear' } });
  assert.deepEqual(raw(images[0]),[0,90,80,70,255]);
  assert.equal(images[0].bytes.includes('internal-project'),false);
  assert.equal(images[0].provenance,'decoded-png');
  const base = rgbaPNG(2,5,plane(...Array(40).fill(0)));
  const rows = [
    0,2,4,6,8,4,8,12,16,
    1,2,4,6,8,2,4,6,8,
    2,0,0,0,0,0,0,0,0,
    3,1,2,3,4,1,2,3,4,
    4,0,0,0,0,0,0,0,0,
  ];
  const filtered = Buffer.concat([base.subarray(0,33),chunk('IDAT',deflateSync(plane(...rows))),
    base.subarray(-12)]);
  const [image] = packageTextures([], { sample: { bytes:filtered, colorSpace:'srgb' } }).images;
  assert.deepEqual(raw(image),Array(5).fill(rows.slice(0,9)).flat());
});

test('reject lost sources, bad dimensions, references, budgets and corrupt images', () => {
  const pack = (map, options) => packageTextures([],map,options);
  assert.throws(() => packageTextures([material]),/Missing/);
  assert.throws(() => packageTextures([material], { paint:orm }),/colorSpace/);
  assert.throws(() => pack({ paint, Paint:paint }),/collision/);
  assert.throws(() => pack({ '../paint':paint }),/Invalid texture id/);
  assert.throws(() => pack({ paint:{ ...paint, path:'internal-project' } }),/Unexpected/);
  assert.throws(() => pack({ paint },{ maxBytes:1 }),/budget/);
  assert.throws(() => pack({ paint },{ maxPixels:1 }),/budget/);
  assert.throws(() => pack({ paint:{ ...paint, width:1 } }),/texture data/);
  const bytes = rgbaPNG(2,1,paint.rgba);
  bytes[41] ^= 1;
  assert.throws(() => pack({ paint:{ bytes,colorSpace:'srgb' } }),/Invalid PNG chunk/);
  assert.deepEqual(packageTextures([{}]).images,[]);
});
