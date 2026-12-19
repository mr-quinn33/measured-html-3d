# Build a hinged lamp

EN / [zh-CN](README.zh-CN.md)

Use Node 20+ from the repository root. Review code before running it. Scenes
execute as JavaScript. Create a fresh study folder. If it already exists, use
a different name throughout this guide.

```sh
node -e "require('node:fs').mkdirSync('proof/lamp-study',{recursive:true})"
```

Save this code as `proof/lamp-study/lamp.js`. Each unit represents one centimetre.
The arm rotates about the pin 26 cm above the floor. Its parts use coordinates
relative to the hinge.

```js
s.set({ title: 'Lamp', metresPerUnit: 0.01 });
s.box('foot', [0,0,1], [22,16,2], '#24586b');
s.rod('post', [0,0,2], [0,0,26], 1, '#dba95f');
s.rod('pin', [0,-2,26], [0,2,26], 1.5, '#24586b');
s.group('hinge', { at: [0,0,26] }, () => {
  s.rod('arm', [0,0,0], [16,0,0], 0.8, '#dba95f');
  s.rod('shade', [16,0,-6], [16,0,0], 5, '#d76039', { end: 2 });
});
const tilt = angle => s.pose('hinge', { turn: [0,angle,0] });
s.action('Tilt', () => tilt(30));
s.action('Reset arm', () => tilt(0));
s.view('side', 'Side', { yaw: 0, pitch: 0, span: 'auto', padding: 1.5 });
s.test('Fixed pivot', () => {
  try {
    for (const angle of [0,30]) {
      tilt(angle);
      const [x,y,z] = s.point('hinge');
      s.expect(Math.hypot(x,y,z-26) < 1e-7, 'Pivot moved');
      s.expect(s.bounds('shade').lo[2] > s.bounds('foot').hi[2], 'Shade too low');
    }
  } finally {
    tilt(0);
  }
});
```

Run each command in order. Stop on error.

```sh
node skills/build-html-3d/scripts/html3d.mjs check proof/lamp-study/lamp.js
node skills/build-html-3d/scripts/html3d.mjs build proof/lamp-study/lamp.js proof/lamp-study/lamp.html
node skills/build-html-3d/scripts/html3d.mjs audit proof/lamp-study/lamp.html
node skills/build-html-3d/scripts/html3d.mjs glb proof/lamp-study/lamp.js proof/lamp-study/lamp.glb
node skills/build-html-3d/scripts/html3d.mjs extract proof/lamp-study/lamp.html proof/lamp-study/back.js
node skills/build-html-3d/scripts/html3d.mjs check proof/lamp-study/back.js
```

Both checks should list `Fixed pivot` under `passed`. They check the hinge
position and shade clearance at 0° and 30° only. Change the hinge height to
25 in a scratch copy and expect `Pivot moved`. Restore 26 and check again.

Open `proof/lamp-study/lamp.html` offline in a WebGL 2 browser. Press **Tilt**,
then **Reset arm**. The arm should lower and return while the pin stays put.
The test restores the initial pose, so lamp.glb contains the horizontal arm.
The root converts centimetres to metres and Z-up to Y-up. Check the 0.26 m
pivot height after import. The GLB omits controls and motion. Keep the HTML
and recovered back.js for editing. Extraction omits reference images.

## Pick a starting scene

[Starter](../../examples/starter.html) shows a swinging weight.
[Fan](../../examples/fan.html) combines custom blades and speed controls.
[Headland](../../examples/headland.html) demonstrates landscape lighting.
[Orrery](../../examples/orrery.html) nests moving frames.
[Signal](../../examples/signal.html) displays synthetic measurements.
[Relay](../../examples/relay.html) handles puzzle input.
Download trusted pages before opening them.

See [architecture](../architecture/README.md), [troubleshooting](../faq/README.md)
and the [first contribution exercise](../../CONTRIBUTING.md). Keep English and
Simplified Chinese onboarding in the same change for every user-facing feature.
Mirror steps, warnings, examples, links and image descriptions. Test both
command sequences separately and flag any missing translation review.
