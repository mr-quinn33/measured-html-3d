import assert from 'node:assert/strict';
import { inflateSync } from 'node:zlib';
import { png } from '../../../skills/build-html-3d/scripts/export/png.mjs';
import { raster } from '../../../skills/build-html-3d/scripts/export/raster.mjs';

const bytes = png(1, 2, Uint8Array.of(1,2,3,4,5,6));
assert.deepEqual([...inflateSync(bytes.subarray(41,41+bytes.readUInt32BE(33)))], [0,1,2,3,0,4,5,6]);
assert.throws(() => png(1,2,Buffer.alloc(4)));
const draw = { id: 3, material: 7, world: [1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1],
  mesh: { data: [-1,-1,0,0,0,1, 1,-1,0,0,0,1, 0,1,0,0,0,1], indices: [0,1,2] } };
const view = { width: 3, height: 3, origin: [0,0,5], right:[1,0,0], up:[0,1,0], forward:[0,0,-1], ppu:1 };
const result = raster({draws:[draw]},view);
assert.equal(result.part[4],3);
assert.equal(result.material[4],7);
assert.equal(result.depth[4],5);
assert.equal(result.depth[0],0);
assert.equal(result.normals[14],1);
draw.mesh.indices.reverse();
assert.equal(raster({draws:[draw]},view).part[4],0);
