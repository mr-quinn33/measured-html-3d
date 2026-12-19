import { test } from 'node:test';
import assert from 'node:assert/strict';
import { resource, load } from '../../../skills/build-html-3d/scripts/source.mjs';
import { sampleClip, decompose } from '../../../skills/build-html-3d/scripts/export/clips.mjs';

const design = id => resource('assets/examples/' + id + '.js');

test('angles at keys and halfway between keys preserve source pivot matrices', () => {
  for (const [id, parts] of [['starter', ['weight']], ['orrery', ['outer', 'middle', 'inner']],
    ['fan', ['rotor']]]) {
    const source = design(id), s = load(source);
    const { tracks } = sampleClip(source);
    assert.deepEqual(tracks.map(t => t.id).sort(), parts.sort());
    let worst = 0;
    for (const track of tracks) {
      assert.equal(track.path, 'rotation');
      if (id !== 'starter') assert.ok(track.times.length < 10);
      const axis = id === 'starter' ? 0 : 2;
      const angles = track.values.map(q => 2 * Math.atan2(q[axis], q[3]));
      for (let j = 1; j < angles.length; j++) {
        while (angles[j] - angles[j - 1] > Math.PI) angles[j] -= 2 * Math.PI;
        while (angles[j] - angles[j - 1] < -Math.PI) angles[j] += 2 * Math.PI;
      }
      if (id === 'fan') assert.ok(Math.abs(angles.at(-1) + 395 * Math.PI / 180) < 1e-10);
      const n = s.nodes.get(track.id), pivot = n.local.slice(12, 15);
      for (let j = 0; j <= 120; j++) {
        const t = j / 60;
        s.animate(t, 0);
        assert.deepEqual(n.local.slice(12, 15), pivot);
        const i = Math.max(1, track.times.findIndex(x => x >= t));
        const f = (t - track.times[i - 1]) / (track.times[i] - track.times[i - 1]);
        const a = angles[i - 1] * (1 - f) + angles[i] * f;
        const ref = axis === 0 ? Math.atan2(n.local[6], n.local[5]) : Math.atan2(n.local[1], n.local[0]);
        worst = Math.max(worst, Math.abs(Math.atan2(Math.sin(a-ref), Math.cos(a-ref))));
      }
    }
    console.log(id, 'max angle error (rad)', worst);
    assert.ok(worst < (id === 'starter' ? 0.00056 : 1e-10));
  }
});

test('stateful replay, start offset, translation, scale and step', () => {
  const src = design('starter') + `
    let x = 0;
    s.onFrame((t, dt) => {
      x += dt;
      s.pose('weight', { at: [x, 0, 1], scale: [1, 1+x, 1] });
    });`;
  assert.throws(() => sampleClip(src), /replay/);
  const options = { name: 'Test', start: 1, duration: 0.75, fps: 4,
    loop: true, replay: true, interpolation: 'STEP' };
  const clip = sampleClip(src, options);
  assert.deepEqual(clip, sampleClip(src, options));
  assert.deepEqual(clip.tracks[0].times, [0, 0.25, 0.5, 0.75]);
  assert.deepEqual(clip.tracks[0].values[0], [1, 0, 1]);
  assert.deepEqual(clip.tracks[1].values.at(-1), [1, 2.75, 1]);
  assert.throws(() => sampleClip(src, { fps: 0 }), /settings/);
  assert.throws(() => sampleClip(src + "s.onFrame(t => { if (t) s.nodes.delete('weight'); });",
    options), /topology/);
  assert.throws(() => decompose([1,0,0,0, 1,1,0,0, 0,0,1,0, 0,0,0,1]), /shear/);
});

test('omit animated empty groups pruned by the static snapshot', () => {
  const source = `
    s.set({seekable:true});
    s.group('empty', () => {});
    s.box('visible',[0,0,0],[1,1,1],'#ffffff');
    s.onFrame(t => {
      s.pose('empty',{at:[t,0,0]});
      s.pose('visible',{at:[0,t,0]});
    });
  `;
  assert.deepEqual(sampleClip(source).tracks.map(t=>t.id),['visible']);
});
