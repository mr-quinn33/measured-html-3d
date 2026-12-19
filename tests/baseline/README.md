# Compatibility observations

Run `node tests/baseline/check.mjs` from the project root. Use `--print` to inspect a candidate snapshot on stdout. Review changes manually. The checker exercises help, invalid input and each demo’s CLI check. For round trips, overwrite protection, camera fitting and the optional independent GLB validator run `npm test`.

The snapshot records shown draws and their triangle totals, GLB counts in nodes/meshes/materials/accessors order and two landmarks per camera. Each landmark projects vertex zero of the first or last shown draw to [x, y, depth] at width 1200 and authored aspect, rounded to four decimals.

Single sequential run on Windows x64, Node 24.18.0 at 5a57a44. Build covers load, check and bundle in memory. Timings and byte lengths are observations only. The checker emits current values on stderr.

| Scene | HTML bytes | GLB bytes | Build ms | GLB ms |
| --- | ---: | ---: | ---: | ---: |
| fan | 92632 | 1216244 | 832 | 21 |
| headland | 97495 | 826912 | 492 | 16 |
| orrery | 87205 | 1414048 | 937 | 15 |
| relay | 83733 | 104916 | 225 | 2 |
| signal | 81960 | 72884 | 40 | 2 |
| starter | 78013 | 70264 | 39 | 1 |

Run `npm run visual -- --full --hardware` separately with the optional browser driver. The baseline covered 54 offline layouts with no network requests or errors. Reset (0), clay (N, including static scenes), hide UI (H), help dismissal (Escape), picking and preview clay/orbit switching passed. The runner rejected disabled clay and detached ridge shading. Preserve the ridge contact response above 4 and at most one level of deviation for ridge samples from index 3 and all raised rail samples.
