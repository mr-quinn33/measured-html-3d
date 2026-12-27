import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { bakeMaterial } from '../../../skills/build-html-3d/exporters/bake/index.mjs';
import { packageTextures, portableMaterial } from '../../../skills/build-html-3d/scripts/handoff.mjs';

export const source = readFileSync(new URL('paddle.js', import.meta.url), 'utf8');
const hash = file => createHash('sha256').update(readFileSync(new URL(file, import.meta.url))).digest('hex');
export const renderInputs = {
  rendererSha256: hash('render.mjs'), pixelReaderSha256: hash('../../export/views/png.mjs'),
  width: 960, height: 640, samplesPerAxis: 2, light: [-0.32,-0.87,0.6], ambient: 0.31,
  background: [232,235,233],
};

// Unlit paint and relief. The ridges lean upwards to make a flipped normal
// channel or a missing mirrored tangent conspicuous under a grazing light.
const maps = bakeMaterial({}, {
  width: 128, height: 64, supersample: 2,
  sample({ u, v }) {
    const stripe = Math.abs(u + 0.47 * Math.abs(v - 0.5) - 0.64) < 0.15;
    const rib = 2 * Math.PI * (9*u + 3*v);
    const slope = Math.cos(rib);
    return {
      baseColor: stripe ? [1,0.84,0.46,1] : [0.85,0.095,0.032,1],
      emissive: stripe ? [0.55,0.21,0.018] : [0,0,0],
      occlusion: 0.83 + 0.16 * Math.sin(rib),
      roughness: stripe ? 0.28 : 0.63, metallic: stripe ? 0.6 : 0.12,
      normal: [0.56*slope,0.28*slope,1],
    };
  },
});
const bind = id => ({ id, sampler: { magFilter: 9728, minFilter: 9728 } });
const materials = [
  portableMaterial({ baseColor: [0.96,0.49,0.13,1], roughness: 0.32, metallic: 0.7 }),
  portableMaterial({
    metallic: 1, roughness: 1, normalScale: 0.82, occlusionStrength: 0.8, emissive: [0.6,0.4,0.2],
    textures: {
      baseColor: bind('baseColor'), emissive: bind('emissive'), normal: bind('normal'),
      occlusion: bind('orm'), metallicRoughness: bind('orm'),
    },
  }),
];
const { baseColor, emissive, normal, orm } = maps;
export const textures = packageTextures(materials, { baseColor, emissive, normal, orm });

// A tapered cap and a thin adhesive reflector share one local fitting. The
// cap starts at x = 0 and the film extends back down the face of the arm.
function fitting() {
  const positions = [], normals = [], indices = [];
  const rim = [[0,-2],[1.25,-1.5],[1.25,1.5],[0,2]];
  const points = [-0.82,0.82].flatMap(y => rim.map(([x,z]) => [x,y,z]));
  function face(ids, n) {
    const start = positions.length / 3;
    for (const i of ids) {
      positions.push(...points[i]);
      normals.push(...n.map(x => x / Math.hypot(...n)));
    }
    indices.push(...[0,1,2,0,2,3].map(i => i + start));
  }
  face([0,1,2,3], [0,-1,0]);
  face([4,7,6,5], [0,1,0]);
  face([0,4,5,1], [0.5,0,-1.25]);
  face([1,5,6,2], [1,0,0]);
  face([2,6,7,3], [0.5,0,1.25]);
  face([3,7,4,0], [-1,0,0]);
  const start = positions.length / 3;
  for (const x of [-9.75,-4.875,0]) for (const z of [-1.6,1.6]) {
    positions.push(x,-0.76,z);
    normals.push(0,-1,0);
  }
  // Each half uses one UV tile. The right tile runs backwards from the
  // centre seam. The two shared edge vertices need opposite tangent signs.
  const film = [0,2,3,0,3,1, 2,4,5,2,5,3].map(i => i + start);
  const uv0 = [0,1, 1,1, 1,0, 0,1, 1,0, 0,0,  0,1, -1,1, -1,0, 0,1, -1,0, 0,0];
  return {
    name: 'Reflector fitting', positions, normals, open: true,
    bounds: { min: [-9.75,-0.82,-2], max: [1.25,0.82,2] },
    primitives: [{ slot: 0, indices, corners: {} }, { slot: 1, indices: film, corners: { uv0 } }],
  };
}

export const details = [{
  id: 'tip', parent: 'hinge', local: [1,0,0,0, 0,1,0,0, 0,0,1,0, 14,0,0,1],
  mesh: fitting(), materials,
}];

// Expected locations in centimetres from the mechanical dimensions alone.
export function landmarks(time) {
  const rad = Math.PI/180, yaw = 14*rad, tilt = (30 - 14*Math.cos(Math.PI*time))*rad;
  const place = (x,y,z) => [1.25+x*Math.cos(yaw)-y*Math.sin(yaw),
    -0.75+x*Math.sin(yaw)+y*Math.cos(yaw), z];
  const arm = (x,y,z) => place(-6+x*Math.cos(tilt)-z*Math.sin(tilt), y,
    5.5+x*Math.sin(tilt)+z*Math.cos(tilt));
  return [
    { id: 'bearing-front', point: [0,0,0], world: place(-6,-2.25,5.5) },
    { id: 'hinge', point: [0,0,0], world: arm(0,0,0) },
    { id: 'blade', point: [14,0,0], world: arm(14,0,0) },
    { id: 'tip', point: [1.25,-0.82,1.5], world: arm(15.25,-0.82,1.5) },
  ];
}
