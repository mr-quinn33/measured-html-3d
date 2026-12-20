# Turn a verb into a visible change

Name what changes and what stays fixed. For a fold, measure the tip relative to the hinge. For a reveal, track a gap or a clear sightline. For sorting, keep each value attached to its original ID as its rank changes. Orbit can expose the result, but operating the subject must change its state even with a fixed camera.

## One state for every input

Put the group origin on the hinge and build the part in local coordinates. This arm reaches along +X when folded. Its endpoint rises four units when raised. Use the same setter for the visible buttons and a tap on the part.

```js
s.group('joint', { at: [0, 0, 1] }, () => {
  s.rod('bar', [0, 0, 0], [4, 0, 0], 0.15, '#257777');
});
let raised = false;
function setRaised(value) {
  raised = value;
  s.pose('joint', { turn: [0, raised ? -90 : 0, 0] });
}
s.action('Raise', () => setRaised(true), { pressed: () => raised });
s.action('Fold', () => setRaised(false), { pressed: () => !raised });
s.onPick(hit => {
  if (!hit || !s.inside(hit.part, 'joint')) return false;
  setRaised(!raised);
  return true;
});
```

Keep buttons reachable by touch and keyboard. Check Tab and Enter as well as picking from two angles. If a gesture can conflict with orbit, offer a separate control. Give continuous travel a slider or intermediate stops.

## Time and reversal

For repeated motion, derive poses from elapsed scene seconds in `s.onFrame(t => …)`. Use the viewer clock so pause freezes all linked parts. Avoid two writers setting the same pose. For a reversible transition, start from the current value, cancel the previous transition on new input and honor reduced motion. Reset the subject explicitly. Resetting the camera alone can leave a part mid-travel.

Operate the real control halfway and to both limits. Check clearance, pick targets and label visibility at each state. Reverse and compare the same landmarks with their initial values. Repeat at phone width. For pause, compare two separated samples and confirm movement resumes. See [actions and callbacks](../authoring.md).
