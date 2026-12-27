# Origin register

The public baseline is commit `f8fcbb7`. Its [MIT license](../../LICENSE)
names mr-quinn33 as copyright holder. The records below use that project
credit and its permission to modify and redistribute, subject to retention
of the full notice. For each source path, use `git log --follow -- path`
and the corresponding diffs for credited contributors and edits since import.
This establishes the repository record only. Individual pre-import creation
steps and capture settings are undocumented. Never infer a third party's
permission from a commit.

| Files and origin | Distribution and replacement |
| --- | --- |
| Root policy, metadata, licenses, configuration, Markdown, .github templates, docs text, tools, export contracts, measurement fixtures and tests are project-maintained source. | Project checkout and selected project archive files. Edit the original text or code and review the diff. Keep both licenses identical. |
| Under `skills/build-html-3d/`, SKILL.md, agent metadata, references, scripts, portable exporters and viewer code are project sources. Viewer controls draw inline SVG paths in controls.js. style.css requests local system fonts. | Skill and project archives. Replace paths in controls.js or edit the style sheet and rebuild. No font file or separate icon package ships. |
| The skill's assets/examples contains the six project scene programs. starter is a measurement scene, fan a mechanism, headland a landscape, orrery an animated model, relay a puzzle and signal a synthetic dataset generated in code. landmarks.json uses rounded starter measurements. fan-dimensions.json records two world-space spans from the fan program, at the deck and clevis pivot and across the outside of the front hoop. The fan program declares its direct time sampler. The sheet test checks the spans against the editable model. | Skill and project archives. Edit the scene source and remeasure affected points, including holdouts. Keep data sources documented. |
| examples/{starter,fan,headland,orrery,relay,signal}.html embed the corresponding program, shell, viewer and MIT text via scripts/source.mjs. No reference image is embedded. | Project and individual HTML distribution. Regenerate with `npm run examples -- --replace` after saving manual changes elsewhere. Inspect the result. |
| The original chart chest, basin and calibration shapes are authored as source in tests/skill/turnaround/fixtures. The review page and the six views in docs/turnaround.jpg were generated from the chest in Chromium at 512 px per view. No third-party assets were used. | The project includes fixtures and the screenshot. Regenerate using the [turnaround rehearsal](../../tests/skill/turnaround/README.md) with the preview option, inspect the unmodified offline review page, then verify metadata and update its registered hash. |
| The desktop semaphore in tests/interchange/handoff/paddle.js and its fitting, pigment maps, camera checks and comparison sheet are original project source created with Codex under this repository's MIT license. Geometry, UVs and unlit textures come from dimensions and mathematical functions in the fixture. No imported imagery or third-party models are used. | The project archive includes text sources. The skill provides the optional interface and guides. Rebuild with the [example commands](../../README.md#share-a-finished-scene-with-another-renderer), inspect the four views and review the source pin in audit.mjs. Generated GLBs, PNGs, receipts and HTML stay out of both archives. |
| docs/{fan,headland,orrery,relay,signal}.jpg are README previews of the corresponding project demos from the baseline. | Project only. Recapture the matching scene, check framing, remove private metadata, review attribution and update the hash after approval. |
| Release-generated manifests, checksums and inventories derive from the selected project revision and package contents. | Release outputs only. Rebuild from clean inputs with tools/release.py. Never hand-edit generated evidence. |

## Review before distribution

Run `node docs/provenance/audit.mjs --self-test` at the checkout root.
It checks tracked paths, pins sample inputs, screenshots and licenses by
SHA-256, checks each generated HTML against the current toolkit and rejects
embedded reference images. For packaging, pass the complete list of project
input paths, one per line with forward slashes, to the same script with
`--stdin` before adding generated manifests. The release allowlist determines
what ships. Text and tooling are classified by path. Human review must catch
copied text, embedded assets, misleading extensions and changes to the audit
itself. Check regenerated demos against the corresponding scene sources too.

For each addition or replacement, record the following here before approval.

- Record the exact path and digest, author, rights holder, upstream URL or
  source revision, permission evidence, license version and required wording.
  Keep private evidence outside the distribution.
- Describe modifications, credit placement, permitted formats and territories,
  intended archives, standalone use and how to remove or replace the asset.
  For generated material include tool and version, input rights, generation
  terms, transformations and human review. Check likeness and privacy concerns.
- Contributors must confirm authority to offer project work under MIT.
  For exceptions, have the maintainer review compatibility and add notices to
  [the distribution notices](../../THIRD_PARTY_NOTICES.md) and every affected
  standalone output. Treat embedded references as redistributions, including
  hidden comparison layers. Review exports and screenshots separately.
- Block uncertain origin, missing grants or incompatible conditions. Remove
  the disputed input and regenerate derivatives or obtain permission first.
  Update reviewed pins in audit.mjs and the package allowlist only after
  review. Retest all four archives and the affected demos.

## Adapter sources

The adapters, contract, fixture generator and application tests are project
source under the repository license. The calibration scene uses the existing
fan and an original geometric ruler. Generated binaries and third-party
engine, converter and loader code stay outside all four archives.
