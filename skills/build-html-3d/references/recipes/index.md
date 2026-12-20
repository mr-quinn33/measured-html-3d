# Choose one technique

Which part of the request is most likely to fail? Open only the matching example and jump to the named function or test. Keep the new subject's proportions, palette, framing, title and controls independent of the example.

| Problem | Borrow | Check again | Skip when |
| --- | --- | --- | --- |
| A support must meet a surface | [starter](../../assets/examples/starter.js) compares the lower and upper bounds in `Both uprights meet the base` | Check footprint overlap as well as height | An angled or curved seat needs actual contact points |
| A physical product has pressable parts | [fan](../../assets/examples/fan.js) connects picks and controls to `chooseSpeed` | Each switch must be reachable and move the right assembly | Only the shape matters |
| A moving object connects to a fixed site | [headland](../../assets/examples/headland.js) uses `moor` to follow a moving anchor in world space | Check both endpoints, sag and shoreline contact at extremes | You need a load or fluid simulation |
| An assembly sweeps past obstacles | [orrery](../../assets/examples/orrery.js) builds a rotating group in `arm` and tests swept clearance | Check axis, radius and closest approach throughout travel | The motion bends or stretches the part |
| Spatial values need inspection | [signal](../../assets/examples/signal.js) uses `select` to link a picked mark to its caption | Verify two known values, scale, units and label visibility | Data are categorical or signed and a positive height scale would mislead |
| A puzzle move changes legal state | [relay](../../assets/examples/relay.js) updates state in `turn` and redraws with `refresh` | Check a legal move, undo, reset and a reachable goal | There is no rule or goal to test |

**No close match?** Start a new local JS file with the [scene API](../authoring.md). Set units and a camera, build one defining section and check its silhouette from two sides. The default `init` supplies a working starter. Clear its example content if using it for a blank design.
