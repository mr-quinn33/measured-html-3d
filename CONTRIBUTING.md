# Your first review

Read [conduct](CODE_OF_CONDUCT.md), [support](SUPPORT.md) and [setup](docs/development/README.md). Choose an unclaimed issue with a small reproduction. Ask about scope on that issue before duplicating work. Start a design discussion for API changes, new packages or compatibility risks. Include a use case, alternatives, migration, tests and reversal plan. Report suspected vulnerabilities [privately](SECURITY.md).

## Exercise in a disposable checkout

From the project root, create a topic branch and an ignored study.

```sh
git switch -c study/pendulum
node -e "require('node:fs').mkdirSync('proof',{recursive:true})"
node skills/build-html-3d/scripts/html3d.mjs init proof/study.js --example starter
```

In the copy change the title from `Datum` to `Pendulum study`. Keep IDs and geometry unchanged.

```sh
node skills/build-html-3d/scripts/html3d.mjs check proof/study.js
node skills/build-html-3d/scripts/html3d.mjs build proof/study.js proof/study.html
node skills/build-html-3d/scripts/html3d.mjs audit proof/study.html
```

Open the page offline. Check the title, both views, keyboard access and paused motion. The study stays private. For a real accepted example change edit the corresponding source under `skills/build-html-3d/assets/examples/`, explain intent and measurements, keep a deterministic test, rebuild with `npm run examples -- --replace` after inspecting local changes and request [origin review](docs/provenance/README.md) of the new hash. Review contact, readable labels, focus, narrow displays and reduced motion. Provide text alternatives for images and cues beyond color.

## Prepare a review

- Start from current main, keep unrelated edits separate and stage named files only. Use a verified no-reply identity. Confirm your authority to contribute under MIT. Document third-party permissions, generated inputs, notices and changes.
- Update English and Simplified Chinese onboarding together. Test pasted commands from the stated directory. Preserve code tokens and check translated descriptions with a fluent reviewer when available.
- Run `npm test`, style and [privacy checks](SECURITY.md#before-sharing-changes). Run browser checks for visible changes. Record before/after results, versions, untested platforms and redacted evidence. Inspect the staged diff before committing.
- Open a focused draft for the [responsible maintainer](GOVERNANCE.md), the repository owner by default. Link the issue, describe risks and respond to review with small commits. Recheck after rebasing. The owner resolves disagreements and approves distribution separately.
