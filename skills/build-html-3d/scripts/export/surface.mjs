import { png } from './png.mjs';

// Use the declared clipping interval across all pixels. Preview white is near,
// 1 is far and 0 is reserved for invalid pixels, as in the float stream.
export function surface({depth,normals}, {width,height,id,near,far}) {
  const n = width*height;
  if (depth.length!==n || normals.length!==3*n || !(far>near && near>=0))
    throw Error('Invalid surface dimensions or range');
  const values = Buffer.alloc(n*4), preview = Buffer.alloc(n*3), rgb = Buffer.alloc(n*3);
  for (let i=0; i<n; i++) {
    const d = depth[i];
    if (d===0) continue;
    const f = Math.fround(d);
    if (!(d>=near && d<=far && f>=2**-126 && Number.isFinite(f)))
      throw Error('Depth outside supported range');
    values.writeFloatLE(f,i*4);
    const gray = 1 + Math.round(254*(far-d)/(far-near));
    const j = i*3;
    const len = Math.hypot(normals[j],normals[j+1],normals[j+2]);
    if (!(len>0 && Number.isFinite(len))) throw Error('Invalid surface normal');
    for (let c=0; c<3; c++) {
      preview[j+c] = gray;
      rgb[j+c] = Math.round(127.5*(1+normals[j+c]/len));
    }
  }
  return [
    {role:'depth',view:id,data:values},
    {role:'depth-preview',view:id,data:png(width,height,preview)},
    {role:'normals',view:id,data:png(width,height,rgb)},
  ];
}
