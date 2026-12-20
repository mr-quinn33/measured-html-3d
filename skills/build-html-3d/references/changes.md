# Decide what an edit may change

Keep the original file. For a trusted design, record a short before-and-after checklist outside the page. Use stable part IDs and world landmarks. Keep the original tests and tolerances. If a test encodes the dimension being changed, preserve the old result and explicitly update that one expectation.

For example, “lengthen the signal arm from 6 to 8 cm” can mean axle center to tip center. Confirm the endpoints if the design supports competing interpretations.

| Item | Baseline and expected change |
| --- | --- |
| Requested reach | Measure from pin center to tip center. Expect 6 → 8 cm. Move the tip with the beam. |
| Fixed structure | Arm origin and fixed pin center coincide at (0, 0, 3) cm. Foot minimum Z remains 0. Compare each to the saved value within 0.000001 cm. |
| Finish and controls | Beam stays #e44728. Switch the pilot from #374250 to #85ff8d. Raise and lower without changing that light, then switch it off. |
| Matched views | Save Bench and Front at 760 × 640 before editing, including target, lens, distance, yaw and pitch. Repeat with the same camera. Auto-fit can silently change the framing. |
| Motion | Inspect rest, mid-travel and full lift. For timed motion record exact elapsed seconds. For instant actions sample the underlying poses and click the actual controls separately. |

Check feasibility before building. A 0.5 cm radius tip at full vertical lift reaches 3 + 8 + 0.5 = 11.5 cm. Under a fixed 12 cm shelf this leaves 0.5 cm. A 9 cm arm exceeds the limit by 0.5 cm. If full lift and shelf height are fixed, ask whether 8 cm is acceptable. If all constraints are fixed, explain the conflict and preserve the last working page.

After the edit [repeat the measurements and inspect the same views](inspection.md). Explain any unexpected movement before handing over the revised file.
