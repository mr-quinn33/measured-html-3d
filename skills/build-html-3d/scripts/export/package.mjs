import fs from 'node:fs';
import { dirname, extname, join } from 'node:path';
import { check, digest, load, read, resource } from '../source.mjs';
import { destination } from './files.mjs';
import { snapshotAsset } from './asset.mjs';
import { materialOf, portableMaterial } from './material.mjs';
import { sampleClip } from './clips.mjs';
import { writeAsset } from './gltf/index.mjs';
import { packageTextures } from '../../exporters/textures/index.mjs';
import { previewHTML } from '../../assets/viewer/materials/index.mjs';

// Only the exact bundled design has this known region shader. The small depth
// bias keeps the thickness faces from collapsing in a radial projection.
function blades(asset) {
  const ids = new Set();
  for (const node of asset.nodes) if (node.extras.tag === 2 && node.mesh !== null) {
    const mesh = asset.meshes[node.mesh];
    for (const p of mesh.primitives) {
      ids.add(node.materials[p.slot]);
      p.corners.uv0 = p.indices.flatMap(i => {
        const [x,y,z] = mesh.positions.slice(i*3,i*3+3);
        return [(Math.hypot(x,y)+0.003*z)/11, 0.5+0.15*Math.atan2(y,x)+0.01*z];
      });
    }
  }
  return ids;
}

async function maps(asset, fan) {
  const { bakeMaterial } = await import('../../exporters/bake/index.mjs');
  const sources = {}, radial = fan ? blades(asset) : new Set();
  const materials = asset.materials.map((m,i) => {
    const gradient = radial.has(i);
    const sample = ({u}) => {
      const t = Math.max(0,Math.min(1,(11*u-3)/8)), mix = 0.45*t*t*(3-2*t);
      const color = [1,0.67,0.29].map((c,k) =>
        (m.baseColor[k]**(1/2.2)*(1-mix)+c*mix)**2.2);
      return { baseColor:[...color,1] };
    };
    // Preserve the cutout decision even when the threshold lies between
    // consecutive 8-bit alpha values.
    const masked = m.alphaMode === 'MASK';
    const input = masked ? {...m,baseColor:[...m.baseColor.slice(0,3),1]} : m;
    const baked = bakeMaterial(input,gradient ?
      { width:128,height:4,supersample:2,sample } : { width:2 });
    function bind(key) {
      const id = 'm'+i+'-'+key;
      sources[id] = baked[key];
      return { id, sampler:gradient ? {wrapS:33071,wrapT:33071} : {} };
    }
    const orm = bind('orm'), emitting = m.emissive.some(x => x > 0);
    return {
      ...m, baseColor:[1,1,1,masked ? m.baseColor[3] : 1], metallic:1, roughness:1,
      emissive:emitting ? [1,1,1] : [0,0,0],
      losses:gradient ? ['Blade shader approximated by an unlit radial gradient'] : m.losses,
      textures:{ baseColor:bind('baseColor'), metallicRoughness:orm, occlusion:orm,
        normal:bind('normal'), ...(emitting ? {emissive:bind('emissive')} : {}) },
    };
  });
  return packageTextures(materials,sources);
}

export async function bundleAsset(source, options = {}) {
  const {preset = 'textured',strict = false} = options;
  const duration = Number(options.duration ?? 2), fps = Number(options.fps ?? 30);
  if (!['geometry','textured','animated','editable'].includes(preset))
    throw Error('Expected geometry, textured, animated or editable');
  if (!(duration > 0 && duration <= 120 && fps >= 2 && fps <= 240 && duration*fps <= 3600))
    throw Error('Expected duration up to 120 seconds, 2–240 fps and at most 3600 steps');
  const animate = preset === 'animated' || preset === 'editable';
  if (!animate && (options.duration !== undefined || options.fps !== undefined))
    throw Error('Timing options require animated or editable');
  const scene = load(source);
  check(scene);
  const asset = snapshotAsset(scene,{materialOf(n) {
    const m = materialOf(n);
    const {opacity = 1, alphaMode = opacity < 1 ? 'BLEND' : 'OPAQUE', alphaCutoff = 0.5} = n.mat;
    if (alphaMode === 'OPAQUE' && opacity !== 1) throw Error('Opaque material discards opacity');
    m.baseColor[3] = opacity;
    return portableMaterial({...m,alphaMode,alphaCutoff});
  }});
  const original = asset.materials;
  const fan = source === resource('assets/examples/fan.js');
  const textures = preset === 'geometry' ? packageTextures(original) : await maps(asset,fan);
  asset.materials = textures.materials;
  const losses = new Set(), clips = [];
  if (scene.config.surface && !(fan && preset !== 'geometry'))
    losses.add('Custom shader omitted. Static material factors only.');
  if (source === resource('assets/examples/headland.js'))
    losses.add('Animated water and foam omitted. The sea uses its initial level and base color.');
  else if (scene.config.live) losses.add('Live shader animation omitted.');
  if (scene.actions.length || scene.hooks.pick || scene.hooks.key)
    losses.add('Interaction omitted. Keep the HTML for controls and application logic.');
  if (scene.hooks.frame) {
    const known = ['starter','orrery'].some(id => source === resource('assets/examples/'+id+'.js'));
    if (animate && (scene.config.seekable === true || known)) {
      const clip = sampleClip(source,{duration,fps});
      clips.push(clip);
      // Clip-specific omissions remain in the clip record. The scene report
      // above already accounts for controls and shader replacements.
    } else losses.add(animate ? 'Motion frozen. No deterministic replay declared.' :
      'Motion frozen at the initial pose.');
  }
  for (const m of asset.materials) for (const reason of m.losses) losses.add(reason);
  if (strict && losses.size) throw Error('Strict export refused: '+[...losses].join(' '));
  const format = preset === 'editable' ? 'gltf' : 'glb';
  const {files,idMap} = writeAsset(asset,{format,textures,clips});
  const materials = asset.materials.map((m,i) => ({
    index:i, source:original[i], bindings:m.textures, losses:m.losses,
    parts:asset.nodes.filter(n => n.materials.includes(i)).map(n => n.id),
  }));
  files['preview.html'] = Buffer.from(previewHTML(textures));
  files['losses.txt'] = Buffer.from([
    'Transfer report • '+preset, ...losses,
    ...materials.flatMap(m => m.losses.map(reason =>
      'Material '+m.index+' ('+m.parts.join(', ')+'): '+reason)),
    'Studio lighting and the original viewer are separate. Compare unlit channels.', '',
  ].join('\n'));
  const manifest = {
    version:1, generator:'Measured HTML 3D 1.2.0', preset, format,
    input:{sha256:digest(source),encoding:'UTF-8, LF, no BOM'},
    dependencies:{node:process.versions.node,zlib:process.versions.zlib},
    metresPerUnit:asset.metresPerUnit, up:'Y', idMap, materials,
    quality:{projection:fan && textures.images.length ? 'box and radial blade' : textures.images.length ? 'box' : null,
      sampling:fan && textures.images.length ? '2x2 blade, constant elsewhere' : 'constant',
      precision:'float32 geometry, 8-bit maps'},
    clips:clips.map(({tracks,...c}) => ({...c,channels:tracks.length})),
    losses:[...losses], legend:{orm:'R occlusion, G roughness, B metallic',
      normal:'tangent +Y',baseColor:'sRGB, straight alpha',emissive:'sRGB'},
    images:textures.images.map(({bytes,uri,...m}) => ({...m,
      ...(format === 'gltf' ? {uri} : {}),bytes:bytes.length})),
    imageIndex:textures.byId,
    files:Object.entries(files).map(([path,data]) => ({path,bytes:data.length,sha256:digest(data)})),
  };
  files['manifest.json'] = Buffer.from(JSON.stringify(manifest,null,2)+'\n');
  return { files,manifest };
}

export async function runAsset(input,directory,options = {}) {
  if (extname(input).toLowerCase() !== '.js') throw Error('Expected a trusted .js scene');
  const root = destination(directory);
  const { files,manifest } = await bundleAsset(read(input),options);
  const dryRun = !!options['dry-run'];
  if (!dryRun) {
    destination(directory);
    fs.mkdirSync(dirname(root),{recursive:true});
    const stage = fs.mkdtempSync(join(dirname(root),'.html3d-asset-'));
    try {
      for (const [name,data] of Object.entries(files)) {
        const file = join(stage,name);
        fs.mkdirSync(dirname(file),{recursive:true});
        fs.writeFileSync(file,data,{flag:'wx'});
        if (!fs.readFileSync(file).equals(data)) throw Error('Asset verification failed');
      }
      destination(directory);
      fs.renameSync(stage,root);
    } catch (e) {
      fs.rmSync(stage,{recursive:true,force:true});
      throw e;
    }
  }
  return {dryRun,files:Object.keys(files),bytes:Object.values(files).reduce((n,b)=>n+b.length,0),
    losses:manifest.losses};
}
