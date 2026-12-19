const slots = ['baseColor', 'metallicRoughness', 'normal', 'occlusion', 'emissive'];
const wraps = [33071, 33648, 10497];

function fields(obj, keys) {
  if (!obj || typeof obj !== 'object' || Array.isArray(obj)) throw Error('Expected material record');
  for (const key of Object.keys(obj)) {
    if (!keys.includes(key)) throw Error('Unknown material field ' + key);
  }
}
function choice(x, allowed, key) {
  if (!allowed.includes(x)) throw Error('Invalid ' + key);
  return x;
}
function number(x, key, max = 1) {
  if (!Number.isFinite(x) || x < 0 || x > max) throw Error('Invalid ' + key);
  return x;
}
function vector(x, size, key, max) {
  if (!Array.isArray(x) || x.length !== size) throw Error('Invalid ' + key);
  return Array.from(x, c => number(c, key, max));
}
function texture(slot, binding) {
  fields(binding, ['id', 'colorSpace', 'texCoord', 'scale', 'sampler']);
  const color = slot === 'baseColor' || slot === 'emissive';
  const { id, colorSpace = color ? 'srgb' : 'linear', texCoord = 0,
    scale = [1, 1], sampler = {} } = binding;
  if (typeof id !== 'string' || !/^[a-z0-9][a-z0-9_.-]*$/i.test(id)) throw Error('Invalid image id');
  fields(sampler, ['wrapS', 'wrapT', 'magFilter', 'minFilter']);
  const { wrapS = 10497, wrapT = 10497, magFilter = 9729, minFilter = 9987 } = sampler;
  const repeat = vector(scale, 2, 'scale', Infinity);
  if (repeat.includes(0)) throw Error('Invalid scale');
  return {
    id, colorSpace: choice(colorSpace, [color ? 'srgb' : 'linear'], 'colorSpace'),
    texCoord: choice(texCoord, [0, 1], 'texCoord'), scale: repeat,
    sampler: {
      wrapS: choice(wrapS, wraps, 'wrapS'), wrapT: choice(wrapT, wraps, 'wrapT'),
      magFilter: choice(magFilter, [9728, 9729], 'magFilter'),
      minFilter: choice(minFilter, [9728, 9729, 9984, 9985, 9986, 9987], 'minFilter'),
    },
  };
}

export function portableMaterial(input = {}) {
  fields(input, ['version', 'baseColor', 'metallic', 'roughness', 'emissive', 'doubleSided',
    'alphaMode', 'alphaCutoff', 'normalScale', 'occlusionStrength', 'textures', 'losses']);
  const { version = 1, baseColor = [1, 1, 1, 1], metallic = 0, roughness = 0.55,
    emissive = [0, 0, 0], doubleSided = false, alphaMode = 'OPAQUE', alphaCutoff = 0.5,
    normalScale = 1, occlusionStrength = 1, textures = {}, losses = [] } = input;
  fields(textures, slots);
  if (!Array.isArray(losses) || Array.from(losses).some(x => typeof x !== 'string' || !x.trim())) {
    throw Error('Invalid material losses');
  }
  return {
    version: choice(version, [1], 'material version'),
    baseColor: vector(baseColor, 4, 'baseColor'),
    metallic: number(metallic, 'metallic'), roughness: number(roughness, 'roughness'),
    emissive: vector(emissive, 3, 'emissive'),
    doubleSided: choice(doubleSided, [false, true], 'doubleSided'),
    alphaMode: choice(alphaMode, ['OPAQUE', 'MASK', 'BLEND'], 'alphaMode'),
    alphaCutoff: number(alphaCutoff, 'alphaCutoff'),
    normalScale: number(normalScale, 'normalScale', Infinity),
    occlusionStrength: number(occlusionStrength, 'occlusionStrength'),
    textures: Object.fromEntries(slots.filter(k => Object.hasOwn(textures, k))
      .map(k => [k, texture(k, textures[k])])),
    losses: [...losses],
  };
}

// Preserve the legacy GLB factor conversion, including its 2.2 transfer curve.
export function materialOf(n, { surface } = {}) {
  const m = n.mat;
  const rgb = vector(m.rgb, 3, 'rgb').map(c => c ** 2.2);
  const emit = number(m.emit ?? 0, 'emit', Infinity);
  const losses = [];
  if (rgb.some(c => c * emit > 1)) losses.push('Emission clamped to the portable range');
  if (m.grain || (m.pattern && m.pattern !== 'plain')) {
    losses.push('Procedural detail omitted, using uniform factors');
  }
  if (surface || n.tag || m.surface) {
    losses.push('Custom surface region uses static factors, shader effects and animation omitted');
  }
  return portableMaterial({
    baseColor: [...rgb, 1], metallic: m.metal, roughness: m.roughness,
    doubleSided: n.mesh.open, emissive: rgb.map(c => Math.min(1, c * emit)), losses,
  });
}
