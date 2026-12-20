# Build from sections and landmarks

Start with the largest span and a second dimension independent of it. Write down units, which dimensions are inferred and where the object touches its support. Sketch the front and profile in numbers. Compare width, height, depth and the negative spaces between parts before adding surface detail.

## Rigid parts

Cut an imaginary section through the most important joint. Follow the profile from the outside across the lip and back down the inside. For example, this bearing has a 2 mm wall and 0.25 mm radial clearance around its shaft. Use the [scene API](../authoring.md) with millimetres here.

```js
s.set({metresPerUnit: .001});
s.lathe('sleeve', [0,0,0], [[7,0],[7,12],[5,12],[5,0]],
  '#ac7942', {closed:true, segments:64});
s.group('spindle', {at:[0,0,0]}, () => {
  s.rod('shaft', [0,0,-2], [0,0,14], 4.75, '#7894a4');
  s.box('key', [2,0,15], [12,3,2], '#263d52');
});
s.pose('spindle', {turn:[0,0,45]});
```

Compare the spindle origin to the fixed bearing center and the key underside to the sleeve top throughout travel. Check the real faceted opening too. At 64 sides its minimum radius is 5 × cos(π/64). Finish the hidden ends and inspect along the shaft. For a lid, check seating height separately from side clearance. For a handle, look through the grip and check both roots enter solid material.

## Living forms

- From a permitted reference mark the eye line, jaw, shoulder, hip, load-bearing joints and contact patches. Record each as a fraction of body length. Cross-check depth in profile. Flag inferred widths and hidden limbs. With no reference, state which proportions are illustrative.
- Block rib cage and pelvis as distinct tilted masses. Place nearer and farther feet separately. Vary the section through a limb with tapered rods or a sampled tube. Round the transitions, preserve the silhouette at bends and check the spaces under the jaw and between legs. Check the spine and haunches from behind.
- Parent moving parts at their anatomical attachment. Put the child geometry in that local frame. Rotate at the root and check the distal tip moves while the root stays seated. Use different resting angles where posture calls for them.

## Prove the form

Inspect front, side, rear and an untextured clay view at the same pose. Hide titles. Which contour identifies the subject? If color alone distinguishes the parts, revise the section or pose. Test contact separately with `s.bounds('foot').lo[2]` against a level floor, or measure actual contact points on a sloping surface. Sample the motion including both endpoints and restore the initial pose after testing. Record recognition, contact and mesh validity separately. Valid triangles can still describe a floating foot.
