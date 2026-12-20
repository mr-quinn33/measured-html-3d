// Synthetic swatch only. These assertions compare known bytes, not arbitrary submitted files.
import assert from 'node:assert/strict';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { audit, bundle, check, extract, load, reference } from '../../../skills/build-html-3d/scripts/source.mjs';
import { png, chunk } from '../../../skills/build-html-3d/scripts/export/png.mjs';

assert(process.argv[2], 'Supply a fresh folder');
const dir = resolve(process.argv[2]);
mkdirSync(dir);
const file = name => resolve(dir, name);
const notice = 'Swatch by Sample Studio';
const marker = 'private-location-123';
const image = png(16, 16, Buffer.alloc(16 * 16 * 3, Buffer.from([28, 140, 129])));
const tagged = Buffer.concat([image.subarray(0, 33),
  chunk('tEXt', Buffer.from('Comment\0' + marker)), image.subarray(33)]);
writeFileSync(file('sample.png'), image);
writeFileSync(file('local.png'), tagged);

function build(color, credit = '', picture) {
  const source = [
    "s.set({title:'Tile',eyebrow:" + JSON.stringify(credit || 'Material study') + '});',
    "s.box('tile',[0,0,.25],[4,4,.5],'" + color + "',{bevel:.12});",
    "s.view('front','Top',{yaw:0,pitch:75,aspect:1});",
    "s.view('edge','Edge',{yaw:32,pitch:12,aspect:1});",
  ].join('\n');
  check(load(source));
  return bundle(source, 'Tile', reference(picture && file(picture)));
}

function verify(html, licensed) {
  const report = audit(html);
  assert.equal(report.reference, licensed, 'Unexpected attachment');
  const source = extract(html);
  assert(!html.includes(dir) && !source.includes('local.png') && !html.includes(marker));
  if (licensed) {
    const data = /src="data:image\/png;base64,([^"]+)"/.exec(html);
    assert(data);
    const bytes = Buffer.from(data[1], 'base64');
    assert(!bytes.includes(marker), 'Private metadata');
    assert.deepEqual(bytes, image);
    assert(source.includes(notice), 'Missing notice');
  } else {
    assert(!html.includes(image.toString('base64')) && !html.includes(tagged.toString('base64')));
  }
  return report.sha256;
}

// Same pixels. Only the licensed case permits distributing the reviewed clean copy.
const matched = build('#1c8c81');
const licensed = build('#1c8c81', notice, 'sample.png');
const independent = build('#c66730');
assert.throws(() => verify(licensed, false), /Unexpected attachment/);
assert.throws(() => verify(build('#1c8c81', '', 'sample.png'), true), /Missing notice/);
assert.throws(() => verify(build('#1c8c81', notice, 'local.png'), true), /Private metadata/);
for (const [name, html] of Object.entries({ matched, licensed, independent })) {
  writeFileSync(file(name + '.html'), html);
  console.log(name, verify(readFileSync(file(name + '.html'), 'utf8'), name === 'licensed'));
}
