// Run at the repository root. Never execute the sample programs here.
import { strict as assert } from 'node:assert';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { audit } from '../../skills/build-html-3d/scripts/source.mjs';

const skill = 'skills/build-html-3d/';
const pins = new Map([
  ['tests/interchange/handoff/paddle.js', '7f4cf12369533b7b7b99932a7fd011b101b35373661a32959b5b75bcd9a198b0'],
  ['docs/turnaround.jpg', '799b435a7d3430daa2f943cc9e99afcadb92f8cc6c73be165e1f704fd9fd9878'],
  ['LICENSE', 'af307eb4c72e27387c00d78890b1c6c6a806ad3060ce2f148625fb1d67ccfa85'],
  ['docs/fan.jpg', 'da9072e1df83fac57d5a6097721f3ce249a83a94d19dc93da6f079f0755bff3e'],
  ['docs/headland.jpg', 'b7ee492f13c3ea02efbd73b6aa4661f8e765b18053bfe58e4ec27ddd0c357a6b'],
  ['docs/orrery.jpg', 'bfbf5f2ddd9dd9d0788078ddf0f14c5910459285c6712872b46e6b22e38205d3'],
  ['docs/relay.jpg', '64d4a8db6911aff8f8537fbc86ad562c817ea24ec698e9ca0e43390cbdc8a5a3'],
  ['docs/signal.jpg', 'd1bfb16b359ce732a0daeaa952f139e52f29fe573833f17625da19e90f6bc722'],
  ['skills/build-html-3d/LICENSE', 'af307eb4c72e27387c00d78890b1c6c6a806ad3060ce2f148625fb1d67ccfa85'],
  ['skills/build-html-3d/assets/examples/fan-dimensions.json', 'c52c7ee59055b5280da8322be745903b7591551241dd17d7036c006cb6a33ef0'],
  ['skills/build-html-3d/assets/examples/fan.js', '378cd2addd062d8f2e0827eba0f2b98c4d512c16ad73653b16583826b73bfa95'],
  ['skills/build-html-3d/assets/examples/headland.js', 'f0724a43897b875de508a58189a02e3923e57993dab74fe164763f313d4ba2f2'],
  ['skills/build-html-3d/assets/examples/landmarks.json', 'f64a2e2d378700c5b9644d1249eb22a6259cd0df497a4e042aa0a7ebb153ab73'],
  ['skills/build-html-3d/assets/examples/orrery.js', 'd45c97e64f1a27e7f1b8cd3301abeb6f4ba3f9e288051ac689ab73e37d6fef73'],
  ['skills/build-html-3d/assets/examples/relay.js', '84fbc8d655e60c313ede1ed03f1006d8f159945eb55031a4419b0c73403bf07f'],
  ['skills/build-html-3d/assets/examples/signal.js', 'fdae5698d25b751fb01378695a34c520471939e20c78090486b9489b763cad8b'],
  ['skills/build-html-3d/assets/examples/starter.js', 'db05d749fbbd0ee97ee2f4b2f9b6a0aa4c9cb285bc04ec7d28f5e5658a01a668'],
]);
const sha = data => createHash('sha256').update(data).digest('hex');
const projectText = /^(?:contracts\/adapters-v1\/README\.md|tests\/engine\/fixtures\/ruler\.js|(?:exporters\/fbx|integrations\/unreal)\/[\w-]+\/[\w.-]+\.(?:md|py|mjs)|[\w.-]+\.md|tests\/interchange\/reader\/legacy\.json|contracts\/(?:asset|material)-v1\/[\w.-]+\.(?:md|mjs|json)|contracts\/export-v1\/(?:README\.md|example\.test\.mjs|(?:in)?valid\.json)|tests\/baseline\/expected\.json|tests\/fixtures\/measure\/(?:wedge|hinge|rod|ruler|scaled|occluded)\.js|\.gitignore|\.gitattributes|\.editorconfig|package\.json|(?:docs|tools|tests|\.github)\/(?:[\w.-]+\/)*[\w.-]+\.(?:md|mjs|py|yml|yaml))$/;
const skillText = /^(?:SKILL\.md|agents\/openai\.yaml|references\/(?:[\w-]+|recipes\/(?:index|form|art-direction|interaction))\.md|exporters\/(?:bake|atlas|package|textures)\/[\w-]+\.mjs|assets\/viewer\/materials\/[\w-]+\.(?:mjs|js)|scripts\/export\/turnaround\/(?:plan|profile|studio|request|measure|review|verify|run)\.mjs|scripts\/(?:export\/(?:gltf\/)?)?[\w-]+\.mjs|assets\/viewer\/(?:[\w-]+\.js|shell\.html|style\.css))$/;
const scenes = ['starter', 'fan', 'headland', 'orrery', 'relay', 'signal'];

function check(paths, read = readFileSync) {
  const files = new Set(paths);
  for (const path of files) {
    if (path.split('/').some(p => p === '.' || p === '..') ||
        !(pins.has(path) || projectText.test(path) ||
          (path.startsWith(skill) && skillText.test(path.slice(skill.length))) ||
          scenes.some(name => path === 'examples/' + name + '.html'))) {
      throw Error('Unregistered origin: ' + path);
    }
  }
  for (const [path, hash] of pins) {
    if (!files.has(path) || sha(read(path)) !== hash) throw Error('Review origin: ' + path);
  }
  const notice = read('LICENSE').toString().trim();
  for (const name of scenes) {
    const path = 'examples/' + name + '.html';
    if (!files.has(path)) throw Error('Missing demo: ' + path);
    const html = read(path).toString();
    if (!html.includes(notice)) throw Error('Missing toolkit notice: ' + path);
    if (audit(html).reference) throw Error('Unreviewed reference: ' + path);
  }
}

const mode = process.argv[2];
if (mode && !['--stdin', '--self-test'].includes(mode)) throw Error('Unknown option');
const paths = mode === '--stdin'
  ? readFileSync(0, 'utf8').split(/\r?\n/).filter(Boolean)
  : execFileSync('git', ['ls-files', '-z'], { encoding: 'utf8' }).split('\0').filter(Boolean);
check(paths);
console.log('Verified provenance inventory for %d paths and six toolkit notices', paths.length);
if (mode === '--self-test') {
  assert.throws(() => check(paths, p => p.endsWith('/paddle.js') ? 'replacement' : readFileSync(p)), /Review origin/);
  assert.throws(() => check([...paths, skill + 'scripts/export/turnaround/unknown.mjs']), /Unregistered origin/);
  assert.throws(() => check([...paths, skill + 'references/recipes/unknown.md']), /Unregistered origin/);
  assert.throws(() => check([...paths, skill + 'assets/examples/unknown.js']), /Unregistered origin/);
  assert.throws(() => check(paths, p => p === 'docs/fan.jpg' ? 'replacement' : readFileSync(p)), /Review origin/);
  assert.throws(() => check(paths, p => p === 'examples/fan.html' ? '' : readFileSync(p)), /Missing toolkit notice/);
  console.log('Rejected unregistered sample, substituted screenshot and missing notice');
}
