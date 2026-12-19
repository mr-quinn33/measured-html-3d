import { portableMaterial } from '../material.mjs';

export function materials(doc, source, textures, store, files, packed) {
  const images = new Map(), samplers = new Map(), bindings = new Map();
  if (!packed && textures) {
    const names = new Set();
    for (const {uri,bytes} of textures.images) {
      if (!/^textures\/map-[a-z0-9][a-z0-9_.-]*\.png$/i.test(uri) ||
          names.has(uri.toLowerCase())) throw Error('Unsafe or duplicate image URI');
      names.add(uri.toLowerCase());
      files[uri] = bytes;
    }
  }
  function texture({id,texCoord,scale,sampler,colorSpace}) {
    if (!textures || !Object.hasOwn(textures.byId,id)) throw Error('Missing packaged texture ' + id);
    const image = textures.images[textures.byId[id]];
    if (image?.colorSpace !== colorSpace) throw Error('Mismatched packaged texture ' + id);
    if (!images.has(image)) {
      const entry = { name:image.id, mimeType:image.mimeType,
        ...(packed ? { bufferView:store(image.bytes) } : { uri:image.uri }) };
      images.set(image,(doc.images ??= []).push(entry)-1);
    }
    const key = JSON.stringify(sampler);
    if (!samplers.has(key)) samplers.set(key,(doc.samplers ??= []).push(sampler)-1);
    const pair = { sampler:samplers.get(key), source:images.get(image) };
    const pairKey = JSON.stringify(pair);
    if (!bindings.has(pairKey)) bindings.set(pairKey,(doc.textures ??= []).push(pair)-1);
    const info = { index:bindings.get(pairKey), texCoord };
    if (scale.some(x => x !== 1)) {
      doc.extensionsUsed = ['KHR_texture_transform'];
      info.extensions = { KHR_texture_transform:{ scale } };
    }
    return info;
  }
  const normalized = source.map(portableMaterial);
  doc.materials = normalized.map((m,i) => {
    const pbr = { baseColorFactor:m.baseColor, metallicFactor:m.metallic, roughnessFactor:m.roughness };
    const out = { name:'Material '+i, pbrMetallicRoughness:pbr, doubleSided:m.doubleSided,
      alphaMode:m.alphaMode, emissiveFactor:m.emissive };
    if (m.alphaMode === 'MASK') out.alphaCutoff = m.alphaCutoff;
    if (m.losses.length) out.extras = { losses:m.losses };
    for (const [slot,binding] of Object.entries(m.textures)) {
      const info = texture(binding);
      if (slot === 'normal') info.scale = m.normalScale;
      if (slot === 'occlusion') info.strength = m.occlusionStrength;
      const parent = slot === 'baseColor' || slot === 'metallicRoughness' ? pbr : out;
      parent[slot+'Texture'] = info;
    }
    return out;
  });
  return normalized;
}
