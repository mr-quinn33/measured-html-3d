# Check an object turnaround

Use a local [browser driver](../../../skills/build-html-3d/references/testing.md) and Chromium with WebGL 2. Run these commands from the project root. Choose a fresh, unused destination for each new export. The scripts create their own directories.

## Try a single object

```sh
node tests/skill/turnaround/fixtures/generate.mjs objects
node skills/build-html-3d/scripts/html3d.mjs views objects/chest.js chart --preset turnaround --part chest --front local --target tripo-h35 --hero --player play --json
node skills/build-html-3d/scripts/html3d.mjs verify-export chart --json
```

Open `chart/review.html` offline. The ring goes on the left and the bail on the right. Look for the offset latch on the front, two hinges on the back, a compass on top and four feet underneath. The contents of `tripo-h35.json` should name only the four lateral beauty images as inputs. No submission is needed.

## Reproduce the measurements

```sh
node tests/skill/turnaround/acceptance.mjs study --large
node tests/skill/turnaround/inspect.mjs study
```

Omit `--large` for a quicker run. The large run renders the chest and basin at 2048 square, with smaller auxiliary cases. Keep `study` outside packaged files. The runs include trusted generated designs and a matching kit HTML with a comparison plate. The CLI subprocess checks offline browser operation. `timings.json` includes browser version, elapsed export milliseconds, package bytes, file counts and identities. It excludes the dry run, independent readback and operator review. Repeating the first command needs a fresh directory.

The second command uses a [standalone PNG reader](../../export/views/png.mjs). It measures the six landmark centroids from part IDs against [known coordinates](fixtures/index.mjs), allowing one pixel. It checks raw depth, normals, material links, common baseline, silhouette padding, neutral background and transparent compositing. Partial edge pixels may differ from pixel-center masks by one pixel. The closed and open sets use one pose per set. The four-image repeat checks that the attached plate stays out of the output on the same driver. Across GPUs compare camera metadata and inspect the images separately.

Inspect the `closed`, `opened`, `well` and `sides` review pages. Switch passes, open a full-size image, test keyboard and narrow layouts, and compare neutral and authored light. The basin's lily should appear on top and in the perspective image. Expect a coverage warning in the review. The script also checks wide, tall, shallow and symmetric objects.

For separate negative tests run the `.test.mjs` files here with Node's test runner. Set `HTML3D_CLI_BROWSER=1` to include browser cases. The CLI and verification suites cover failures during rendering, altered packages and input-slot substitutions. Run `studio.mjs` and `review.mjs` directly with separate new destinations for their browser probes. These are local checks of the exported files. A generated model would need its own review.
