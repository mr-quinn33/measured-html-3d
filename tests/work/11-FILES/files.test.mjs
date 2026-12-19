import assert from 'node:assert/strict';
import fs from 'node:fs';
import { join, resolve } from 'node:path';
import test from 'node:test';
import { plan, publish, verify } from '../../../skills/build-html-3d/scripts/export/files.mjs';

const metadata = JSON.parse(fs.readFileSync(new URL('../../../contracts/export-v1/valid.json', import.meta.url)));
delete metadata.files;
const entries = [
  { role: 'lines', view: 'front', data: '<svg/>' },
  { role: 'sheet', view: null, path: 'sheet.svg', data: '<svg>图</svg>' },
  { role: 'sheet', view: null, path: 'sheet.png', data: Buffer.from([0, 255]) },
];

test('fixed names and schema', async () => {
  assert.equal(plan('depth', 'right'), 'right-depth.f32');
  assert.equal(plan('mask', 'bottom'), 'bottom-mask.png');
  assert.throws(() => plan('lines', '../front'));
  assert.throws(() => plan('sheet', null, 'sheet.svg:stream'));
  assert.throws(() => plan('unknown', 'front'));
  for (const change of [
    m => m.snapshotId = 'wrong', m => m.lossClasses = ['extra'],
    m => m.settings.width = 42, m => m.settings.passes = ['lines'],
    m => m.settings.passes = ['unknown'], m => m.settings.hidden = 'yes',
    m => m.version++, m => m.sourceUnit = 'm', m => m.views[0].ppu++,
    m => m.views[1].right[1] = -1, m => m.parts[0].parent = 1,
    m => m.parts[0].material = 2, m => m.parts[0].world[12]++,
    m => m.bounds.min[0] = Infinity, m => m.pose.part = 'missing',
  ]) {
    const copy = structuredClone(metadata);
    change(copy);
    const root = fs.mkdtempSync(resolve('.html3d-test-schema-'));
    try {
      await assert.rejects(publish(join(root, 'new'), copy, entries), /Export package/);
      assert.deepEqual(fs.readdirSync(root), []);
    } finally {
      fs.rmdirSync(root);
    }
  }
});

test('move, interrupt, refuse overwrite and detect tampering', async () => {
  const root = fs.mkdtempSync(resolve('.html3d-test-files-'));
  const old = join(root, '图 1'), moved = join(root, '图 2'), linked = join(root, 'link');
  const manifest = await publish(old, metadata, entries);
  fs.renameSync(old, moved);
  assert.deepEqual(await verify(moved), manifest);
  await assert.rejects(publish(moved, metadata, entries), /exists/);
  await assert.rejects(publish(old, metadata, [...entries, entries[0]]), /collision/);
  await assert.rejects(publish(old, metadata, [{ ...entries[0], path: '../escape' }]), /path/);
  fs.symlinkSync(moved, linked, 'junction');
  try {
    await assert.rejects(publish(join(linked, 'new'), metadata, entries), /links/);
    await assert.rejects(verify(linked), /links/);
  } finally {
    fs.unlinkSync(linked);
  }
  const write = fs.writeFileSync;
  let calls = 0;
  fs.writeFileSync = (...args) => {
    if (++calls === 2) throw Error('forced interruption');
    return write(...args);
  };
  try {
    await assert.rejects(publish(old, metadata, entries), /forced interruption/);
  } finally {
    fs.writeFileSync = write;
  }
  assert.deepEqual(fs.readdirSync(root), ['图 2']);
  assert.deepEqual(await verify(moved), manifest);
  fs.writeFileSync(join(moved, 'sheet.png'), Buffer.from([0, 254]));
  await assert.rejects(verify(moved), /checksum/);
  manifest.files[0].path = '../escape';
  fs.writeFileSync(join(moved, 'manifest.json'), JSON.stringify(manifest));
  await assert.rejects(verify(moved), /path/);
  for (const name of ['manifest.json', 'sheet.png', 'sheet.svg', 'front-lines.svg']) {
    fs.unlinkSync(join(moved, name));
  }
  fs.rmdirSync(moved);
  fs.rmdirSync(root);
});
