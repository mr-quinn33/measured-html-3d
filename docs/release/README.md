# Maintainer rehearsal

Use reviewed local source, Git, Node 20+ and Python 3.10+ with the standard library. Reserve a clean checkout of the exact commit. Keep reviewed source and independently obtained hashes outside the output folder. A project ZIP has no Git metadata. Build releases from Git.

See the [skill rehearsal guide](../start/maintenance.md) for first-file comparisons and focused checks.

For the optional [turnaround rehearsal](../../tests/skill/turnaround/README.md), compare the generated handoff to the four lateral beauty entries. Inspect the underside, check a critical upper surface and verify the artifacts again after relocation. Test a legacy drawing package too. No online provider operation is required.

## Before building

1. Resolve open blockers, verify scope, owner and backup coverage, check [compatibility](../compatibility/README.md), [security](../../SECURITY.md), [rights](../provenance/README.md) and [supply chain](../supply-chain/README.md). Review every path in the explicit allowlist. Keep proof, references and private reports outside archives.
2. Confirm version, source revision, paired onboarding, notices and changelog. Record affected surfaces, fixes, limitations, migration, rollback and actual OS, browser, GPU and tool versions. Never overwrite a published version with a different build. A rehearsal can retain the development version.
3. Run the local, browser, privacy and independent redacted scanner checks. Inspect actual frames and changes. Review failures and missing coverage with a second reviewer. Hold on unexplained differences.

## Local gate and proposed repository controls

From the clean checkout, configure [optional tools](../development/README.md). Run `npm test`, `npm run check -- --require-validator`, `npm run check:negative`, `npm run privacy` and `npm run visual -- --full --hardware`. Keep visual evidence per [review instructions](../../tests/visual/README.md). Run a redacted history scan. Walk a synthetic report through [triage](../triage/README.md). Record unavailable combinations explicitly.

For owner decision only, consider requiring pull requests and an independent review for main, blocking force pushes and deletion and invalidating stale approvals. Assign the core maintainer to runtime and examples, and the owner plus an independent reviewer to packaging, dependencies and security. Record local evidence in review until an approved check provider exists. Do not require a status that no job emits. Candidate required checks are local verification, privacy and clean package verification, plus hardware review for viewer changes. Keep publishing manual. Avoid long-lived shared tokens. If access is needed, restrict it to one repository, grant only the required permission, expire promptly and revoke on role changes or exposure.

## Rehearsal

Run from the root in **two** clean checkouts of the same commit with fresh dist directories and matching Python and zlib versions.

```sh
git rev-parse HEAD
npm run release
npm run release -- --verify
```

Compare both SHA256SUMS files exactly. Verification rebuilds all four ZIPs in memory and compares all bytes, including the sums. Compare to an independently trusted digest before opening any externally supplied copy. Checksums alone cannot authenticate a publisher. Each MANIFEST.json records the commit, version, toolkit inventory, external tools and SHA-256 of every payload member excluding the manifest itself. External tools are build or test context and are absent from the payload. Inspect the single top-level folder, file set, license and demo notices. Never extract an unverified ZIP over an installation.

In a fresh empty directory unpack the verified skill. From its parent try the following with no additional packages.

```sh
node build-html-3d/scripts/html3d.mjs init sample.js --example starter
node build-html-3d/scripts/html3d.mjs check sample.js
node build-html-3d/scripts/html3d.mjs build sample.js sample.html
node build-html-3d/scripts/html3d.mjs audit sample.html
```

For the optional adapters introduced in 1.3, extract measured-fbx and measured-unreal separately. Check LICENSE,
manifests, and the [paired guide](../adapters/README.md). From the extracted
project generate fresh fixtures. Convert both containers, relocate the FBX
outputs, run the offline application and verify each editor route in a fresh
test project. Reopen each level. Check scale, guard, rotor, materials,
overrides and failed-update recovery. Record packaged results separately.
Inspect the base skill ZIP for unexpected tools and native binaries.

For portable regression coverage, run the [portable checks](../development/README.md#portable-checks).
Inspect the relocated assets, preview channels and declared losses. Compare both fan files at matching times.

For the same candidate, also run the [registered export checks](../development/README.md#registered-export-checks)
and the [standalone fan procedure](../../skills/build-html-3d/references/exports.md#make-the-fan-drawing).
Verify the extracted version with `doctor`. Check three aligned views, the
two authored distances, overall dimensions, ID lookups, binary depth and
the A3 scale bar. Compare manifests using the same machine and browser.
Rehearse `glb` and `extract` with fresh output names. Keep the previous
verified kit to reopen historical deliverables.

Unpack the project separately, run `npm test` from its root and open a trusted demo offline. Keep the previous verified skill, the original editable scenes, custom templates and private references in separate locations. To rehearse rollback, switch the local skill selection back to a separately extracted prior archive after checking its digest against the saved record. Repeat the commands in that fresh directory and compare the same source and expected views. Audit historical HTML with its matching builder. Leave the failed candidate quarantined and restore no vulnerable build.

## Decision

Record revision, all four hashes, actual coverage, gaps and reviewers. Require explicit owner approval for any publication, release notes, advisory coordination and distribution channel. Mark previews clearly and keep them separate from stable downloads. The packer accepts numeric versions only. A prerelease identifier needs a reviewed packaging change. If a distributed build proves defective, stop promotion, preserve evidence, mark it withdrawn with affected hashes, notify users through approved channels and point to a verified safe replacement. Coordinate sensitive fixes [privately](../security/README.md). Never reuse the withdrawn identifier.
