# Fault pairs for scene review

From the project root run the measurement tests with Node. The second command also needs a local Playwright driver, Chrome with WebGL 2 and a fresh output directory. Set HTML3D_PLAYWRIGHT and CHROME_PATH if needed.

```sh
node --test tests/fixtures/measure/measure.test.mjs
node tests/skill/defects/check.mjs new-evidence
```

The checks pass when each intentional fault produces its own expected symptom. Review the corresponding PNGs beside the generated pages. Keep these diagnostic files outside the delivery folder.

| Trigger | Independent expectation |
| --- | --- |
| Ruler unit changes from centimetres to metres | The measurement suite requires a physical length of 0.2 m. |
| Pivot moves one unit | The hinge test checks a front ray against the original arm profile. |
| float | The red foot should touch the plinth at Z = 0. A 0.25 gap fails. |
| echo | A ray at X = −2.8, Z = 1 should miss. A repeated red shape blocks it. |
| target | Click the middle of the red key at (210, 240). Its center should drop from 1 to 0.5. A disabled pick leaves it at 1. |
| labels | The two label rectangles should be separate. A displaced anchor superimposes Blue on Red. |
| drift | A 10-unit square front frame, 600 pixels wide, places the red axis 1.5 units left of center at X = 210. A half-unit camera shift moves it to 180. |
| empty | Moving the camera target past both keys leaves zero rendered geometry pixels. |
| shader | The package check still passes. Opening it reports an undefined missingPigment function. |

For the good control inspect the angled Shadow view. Two floor shadows should remain visible even though there is no third key. The hidden latch stays hidden by design. The crop detail intentionally cuts off both plinth edges while retaining the keys and both labels. Assess these against the intended view before proposing a repair. These synthetic probes do not judge arbitrary scenes or every pixel of a silhouette.
