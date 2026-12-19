# Authoring a scene

A scene file is a JavaScript function body. The injected argument `s` owns its parts, views and callbacks. Use a local file rather than editing the installed skill. The same body runs in Node during the build and inside the generated HTML. Use deterministic JavaScript in construction. Put any interaction that needs the browser inside callbacks.

## A small complete scene

```js
s.set({ title: 'Balance', eyebrow: 'Study 01', accent: '#ffbc75' });
s.box('foot', [0,0,.1], [3,2,.2], '#32475c', { bevel: .04 });
s.group('rotor', { at: [0,0,.2], title: 'Rotor' }, () => {
  s.rod('post', [0,0,0], [0,0,1], .08, '#c9ac87');
  s.beam('vane', [-1,0,1], [1,0,1], .18, .13, '#df7143', { bevel: .025 });
});
s.onFrame(t => s.pose('rotor', { turn: [0,0,t*36] }));
s.view('hero', 'Overview', { yaw: 23, pitch: 27, padding: 1.35 });
s.view('side', 'Elevation', { yaw: 0, pitch: 0, span: 'auto', padding: 1.4 });
s.test('Bearing meets its seat', () => {
  s.expect(Math.abs(s.point('rotor')[2] - s.bounds('foot').hi[2]) < 1e-7, 'Foot gap');
});
```

The [pendulum](../assets/examples/starter.js) is the smallest complete example. See the [orrery](../assets/examples/orrery.js) for swept clearances, [fan](../assets/examples/fan.js) for a procedural blade mesh, [headland](../assets/examples/headland.js) for environmental shading, [data display](../assets/examples/signal.js) for instancing and [puzzle](../assets/examples/relay.js) for state changes and screen hits.

## Geometry

Use a right-handed frame. X points right, Y into the scene and Z up when facing forward at zero yaw. Positions and lengths share one chosen unit. `s.set({metresPerUnit: .01})` makes one unit a centimetre on GLB export. The default is one metre. Rotations are degrees. JavaScript trigonometry takes radians.

Each call takes a unique string ID first. The final material `m` is a six-digit hex color or a finish object. The last `opt` argument is optional.

| Constructor | Geometry in the parent frame |
| --- | --- |
| `s.box(id, center, size, m, opt)` | Full dimensions `[width, depth, height]`. `bevel` is a real chamfer smaller than half the shortest dimension. |
| `s.beam(id, a, b, width, depth, m, opt)` | Rectangular beam between endpoints. The long axis is local Z. Use `hint` to fix roll. |
| `s.rod(id, a, b, radius, m, opt)` | Capped cylinder. `end` sets the far radius, including zero for a cone. |
| `s.lathe(id, at, profile, m, opt)` | Revolve `[[radius,z], ...]` around local Z. Order the outer wall from bottom to top. Use `closed:true` to join last to first for a hollow profile. |
| `s.sphere(id, at, r, m, opt)` | Radius or three positive radii for an ellipsoid. `rows` sets latitude subdivisions. |
| `s.ring(id, at, major, minor, m, opt)` | Torus in XY. Use `axis:[0,1,0]` for an upright ring. `sides` controls tube resolution. |
| `s.tube(id, points, radii, m, opt)` | Solid along an open polyline, with a radius or one per point. Sample curves densely at bends. Avoid reversals and a bore wider than the local bend. |
| `s.extrude(id, xy, bottom, top, m, opt)` | One simple, possibly concave polygon without holes. Omit a repeated end point, collinear triples and self intersections. |
| `s.mesh(id, vertices, faces, m, opt)` | `[[x,y,z], ...]` and zero-based triangles `[[i,j,k], ...]`. Reuse shared indices. Give adjacent faces opposite traversal of shared edges. `open:true` permits open boundaries and draws both sides. |

All positions including endpoints are local to the parent. For endpoints, prefer orienting the whole parent over rotating a beam whose endpoints already fix its axis. A beam's local X follows `normalize(hint cross axis)`. The hint must have a component perpendicular to the beam. The default hint is Z for most directions and Y near vertical. For lathed and ring geometry, `axis` selects the local Z direction before the optional Euler rotation. `segments` controls the number of radial divisions. `crease` is the maximum angle in degrees for averaging incident normals. Use zero for flat facets.

- Group parts with `s.group(id, {at,turn,scale,title,note}, () => { ... })`. The options object can be omitted. Scale first, then orient, then rotate around X, Y and Z in that order, then translate. Place geometry relative to its pivot. Avoid negative and zero scale.
- Options for individual parts include `title` and `note` for inspection, `cast:false` for non-shadow-casters, `pick:false` for click-through geometry, `visible:false` and numeric `tag` for the shader. Place a factory under several parents by prefixing all child IDs. IDs are global.
- `s.pose(id, {at,turn,scale,visible,material})` changes only the supplied fields. Values replace the local transform components absolutely. For a sphere, `scale` is its radii. For repeated parts, reuse dimensions and vary transforms and finishes so they can share buffers.
- `s.bounds(id)` returns world-axis `lo, hi, size, center, radius` from actual vertices. A named group includes hidden children. Without an ID it measures visible geometry. `s.point(id, xyz)` maps a local point to world space, defaulting to its origin. `s.node(id)` accesses the retained record. Use `s.update()` before reading its cached `world` matrix directly.
- `s.seed(integer)` resets a reproducible random stream. `s.random()` returns a number in [0, 1). Make a separate seeded sequence for details whose count can change, so later assemblies do not shift.

## Finish and presentation

```js
const bronze = { color:'#c8894b', metal:.8, roughness:.32, grain:.18, pattern:'brushed' };
s.set({
  title:'Study', eyebrow:'Prototype', description:'Drag to turn.',
  sky:'#213448', horizon:'#10131b', accent:'#f7c98b',
  sun:[-3,-4,7], light:'#ffe5bc', ambient:.48, intensity:1.1, exposure:1, shadows:1536
});
```

`metal`, `roughness` and `grain` use [0,1]. Pattern options are `plain`, `stone`, `wood` and `brushed`. `emit` adds nonnegative self-emission. It does not cast light onto neighbors. `sun` points toward a single directional light. `shadows` is the square shadow-map size or zero. See [Rendering and motion](rendering.md) for new material behaviors.

## Views and actions

`s.view(id, label, spec)` adds a camera. The first view opens by default. Appending `#id` to the filename selects a view on load. `#compare` opens the optional comparison. The camera [reference](reconstruction.md) describes `target, yaw, pitch, roll, fov, distance, span, aspect, near, far, compact, padding`.

| API | Behavior |
| --- | --- |
| `s.onFrame((seconds, dt) => {...})` | Set poses from absolute seconds when possible. `dt` is elapsed seconds clamped after stalls. There is an initial call at zero. |
| `s.action(label, (viewer, button) => {...}, opt)` | Adds a scene-specific button. Update its text or trigger a pose change here. Set `opt.pressed` to a function returning a boolean for a toggle. |
| `s.onPick((hit, {x,y,cam,viewer}) => {...})` | Intercepts a click. `hit` is null or `{id,part,t,point}` on the nearest pickable triangle. Return true to suppress the normal inspector. |
| `s.onKey((event,viewer) => {...})` | Handle keys before the viewer shortcuts. Return true when consumed. Preserve keyboard access for native controls. |
| `s.label(id, localPoint, text, opt)` | Project a label every render. Text may be a function of time. For a few markers, `{occlude:true,ignore:[id]}` tests sightlines through other parts. |
| `s.test(label, fn)` | During a trusted build or check, throw via `s.expect(condition, reason)` or return false to reject the design. Keep tests synchronous and free of lasting mutations. |

Register camera-dependent checks with `s.test`. The kit creates `s.camera(viewId, width, height)` after construction and initial poses, once the extents are known. Use `viewer.camera` for the live camera in a browser event. See [Camera and construction](reconstruction.md) for screen rays and testing a complete planar region.

For [registered exports](exports.md), `metresPerUnit` controls unit conversion. The optional `sourceUnit` must agree. Use `seekable:true` only for direct replay from absolute seconds, including a time-only `live:true` shader. The exported pose never replays a user's input history.

One callback per event type. Build all mesh topology during construction, then move parts with `pose`. For custom interfaces use `ui:false` and optionally `orbit:false`. Use `playing:false` for a paused start and `live:true` for time-dependent shader animation without a frame callback. The browser also respects reduced-motion preferences. `maxDpr` caps pixel density, default 2.

Use `s.inside(hit.part, groupId)` to treat a hit on any child as an action on a single assembly. It also matches the group itself. Keep one authority for selection. For example, the [fan](../assets/examples/fan.js) uses the same index for key travel, rotor speed and pressed buttons.

```js
let selected=0;
s.box('switch',[0,0,0],[1,2,.35],'#547594',{bevel:.08});
const choose=i=>{selected=i;s.pose('switch',{turn:[i*25,0,0]});};
['Off','On'].forEach((label,i)=>s.action(label,()=>choose(i),{pressed:()=>selected===i}));
s.onPick(hit=>{
  if (!hit || !s.inside(hit.part,'switch')) return false;
  choose(1-selected);
  return true;
});
```

The viewer reads `pressed` on startup, after actions, after consumed picks and key events, and when refreshing controls. Call `viewer.syncActions()` after an asynchronous change. Set `s.set({status:()=>String(selected),actionsLabel:'Speed',pickHelp:'Select a speed key.'})` to provide a live textual result and accessible control labels. `clearFooter:true` reserves extra space for the controls on small screens. Bare and comparison modes keep the full viewport. Test short landscape and tall portrait layouts as well as desktop.

## Browser integration

After `window.html3d.ready`, the local viewer API exposes `scene`, `camera`, `lens`, `gl`, `time`, `frames`, `playing`, `view`, `clay` and `selection`. Use `choose(id)`, `setTime(t)`, `setPlaying(bool)`, `setClay(bool)`, `setBare(bool)`, `comparison(bool)`, `show(id)` or `isolate(id)`. Pass null to clear selection or isolation. Isolation temporarily freezes moving parts. `setTime` samples absolute-time callbacks with zero elapsed time. It cannot reconstruct a stateful simulation.

`repaint()` schedules a frame. `render()` draws synchronously, useful before reading pixels or inspecting the camera immediately after changing it. `coverage()` counts actual geometry pixels on demand. `pick(x,y)` expects canvas-relative CSS pixels. Interpret `window.html3dError` as a failure. Keep the model functional with local resources alone.
