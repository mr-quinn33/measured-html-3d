# Ask for an offline 3D page

EN / [zh-CN](README.zh-CN.md)

After [installing the skill](../../README.md#install-the-skill), open an empty folder in a fresh agent session. Give the agent local file and command access and Node.js 20 or newer.

> Show me a pocket mirror in 3D with a hinged lid. Let me open it, see the inside and close it again. Give me one offline HTML file.

Describe the action and anything that must stay fixed. Include dimensions if fit matters. A new design needs no code or extra account. If your agent misses the skill, name `$build-html-3d` explicitly.

Open the returned HTML by itself in a WebGL 2 browser. Rotate the view and check the hinge from the side. A packaging check alone cannot confirm the appearance or controls. For a follow-up, attach the trusted page and describe the change.

> Make only the outer lid green. Keep the size, hinge, controls and camera. Save a new HTML and leave the original intact.

Keep the old file for undo. If something looks wrong, describe the view, control and state that expose it. Ask the agent to repeat that check after repair.

[Author checklist](../../skills/build-html-3d/references/quickstart.md) · [Maintainer notes](maintenance.md)

## Optional coding exercise · Build a hinged lamp

Use Node 20+ from the repository root. The separate check and GLB export here demonstrate optional tools. Review code before running it. Scenes
execute as JavaScript. Create a fresh study folder. If it already exists, use
a different name throughout this guide.

```sh
node -e "const fs=require('node:fs'); fs.mkdirSync('proof',{recursive:true}); fs.mkdirSync('proof/lamp-study')"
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
position and shade clearance at 0° and 30° only. In a scratch copy, change only the `hinge` group's anchor from `[0,0,26]` to
`[0,0,25]`. Keep the pin and test fixed. Run `check` on the copy and expect
`Pivot moved`. Restore 26 and check again.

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
