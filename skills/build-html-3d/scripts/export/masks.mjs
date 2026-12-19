import { png } from './png.mjs';

// The caller publishes snapshot.parts and snapshot.materials verbatim as lookup tables.
// Reuse the same nearest hit for all three maps, including thin and unpickable parts.
export function masks({ part, material, depth }, { width, height, id }) {
  const count = width * height;
  if (![width, height].every(n => Number.isInteger(n) && n > 0 && n <= 4096) ||
      ![part, material, depth].every(values => values?.length === count))
    throw Error('Invalid mask dimensions');

  const rgb = Buffer.alloc(count * 3);
  function entry(role) {
    return { role, view: id, data: png(width, height, rgb) };
  }
  for (let i = 0; i < count; i++) {
    if (!Number.isFinite(depth[i]) || depth[i] < 0) throw Error('Invalid mask depth');
    if (depth[i] > 0) rgb.fill(255, i * 3, i * 3 + 3);
  }
  function ids(role, values) {
    for (let i = 0; i < count; i++) {
      const value = values[i];
      if (!Number.isInteger(value) || value < 0 || value > 0xffffff || (value === 0) !== (depth[i] === 0))
        throw Error('Invalid ' + role + ' ID for coverage');
      rgb.writeUIntLE(value, i * 3, 3);
    }
    return entry(role);
  }
  return [entry('mask'), ids('part', part), ids('material', material)];
}
