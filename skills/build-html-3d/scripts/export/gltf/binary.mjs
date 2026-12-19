// Common binary arena for both containers. Never silently truncate a GLB length.
export function padded(n) {
  if (!Number.isSafeInteger(n) || n < 0 || n > 0xfffffffc)
    throw Error('Asset exceeds 32-bit container size');
  return Math.ceil(n/4)*4;
}

export function arena(doc) {
  const chunks = [];
  let length = 0;
  function store(data,target) {
    const byteOffset = length;
    length = padded(length + data.length);
    chunks.push(data);
    if (length > byteOffset+data.length) chunks.push(Buffer.alloc(length-byteOffset-data.length));
    return doc.bufferViews.push({ buffer:0, byteOffset, byteLength:data.length, target })-1;
  }

  function accessor(values, type, target, bounds = false) {
    const width = { SCALAR:1, VEC2:2, VEC3:3, VEC4:4 }[type];
    const count = values.length/width, integer = target === 34963;
    if (!Number.isInteger(count) || count < 1) throw Error('Invalid accessor length');
    const small = integer && values.every(x => x < 65535), step = small ? 2 : 4;
    padded(length+values.length*step);
    const data = Buffer.allocUnsafe(values.length*step);
    const min = Array(width).fill(Infinity), max = Array(width).fill(-Infinity);
    for (let i=0; i<values.length; i++) {
      if (integer) {
        if (small) data.writeUInt16LE(values[i],2*i);
        else data.writeUInt32LE(values[i],4*i);
      } else {
        const x = Math.fround(values[i]);
        if (!Number.isFinite(x)) throw Error('Value outside float32 range');
        data.writeFloatLE(x,4*i);
        if (bounds) {
          min[i%width] = Math.min(min[i%width],x);
          max[i%width] = Math.max(max[i%width],x);
        }
      }
    }
    return doc.accessors.push({ bufferView:store(data,target), componentType:integer ? small ? 5123 : 5125 : 5126,
      count, type, ...(bounds ? { min,max } : {}) })-1;
  }

  function finish(files, packed) {
    doc.buffers = [{byteLength:length}];
    if (!packed) {
      doc.buffers[0].uri = 'scene.bin';
      files['scene.gltf'] = Buffer.from(JSON.stringify(doc,null,2)+'\n');
      files['scene.bin'] = Buffer.concat(chunks,length);
      return;
    }
    const json = Buffer.from(JSON.stringify(doc)), size = padded(json.length);
    const bytes = Buffer.alloc(padded(28+size+length));
    bytes.write('glTF');
    bytes.writeUInt32LE(2,4);
    bytes.writeUInt32LE(bytes.length,8);
    bytes.writeUInt32LE(size,12);
    bytes.write('JSON',16);
    json.copy(bytes,20);
    bytes.fill(32,20+json.length,20+size);
    bytes.writeUInt32LE(length,20+size);
    bytes.write('BIN',24+size);
    let at = 28+size;
    for (const chunk of chunks) at += chunk.copy(bytes,at);
    files['scene.glb'] = bytes;
  }
  return { store, accessor, finish };
}
