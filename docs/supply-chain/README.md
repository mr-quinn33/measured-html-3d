# Reviewing the build chain

Run `node tools/check-dependencies.mjs --self-test` from a reviewed Git checkout. This offline inventory checks the root package, visible manifests and GitHub workflow directory. It rejects new dependency fields, lockfiles, install hooks and hosted workflows pending policy review. It cannot detect vendored or dynamically downloaded code. Inspect imports, binaries, scripts, links and subprocesses in each diff. Compare the resulting bill of materials with archive membership and [notices](../../THIRD_PARTY_NOTICES.md).

## Components

| Component | Role and boundary |
| --- | --- |
| Measured HTML 3D, MIT | First-party skill and demos. No bundled external packages, remote assets or install scripts needed. |
| Node built-ins and browser WebGL 2 | Supplied by the user. npm dispatches project scripts. |
| Git and Python standard library | Contributor checkout, privacy and packaging only. |
| Playwright Core, Chrome and Khronos glTF Validator | External optional development tools, excluded from ZIPs. Check the actual installed license and source before use. |
| Local secret scanner | Independent second check with redaction, outside the distribution. |

Keep optional npm tools in a separate reviewed environment. Pin exact versions, inspect registry integrity and source, nested dependencies, licenses, maintenance and install scripts. Retain a private lock with hashes and restore with `npm ci --ignore-scripts` in that environment. Check browser provenance separately. Record versions in the test record. A proposed repository lock must accompany a dependency rationale, security review, updated inventory and reproducibility test. Revisit tools before releases and on upstream advisories. Update one at a time, rerun regressions and retain the prior verified lock for rollback.

## Isolation and cost

Local checks require no hosted jobs, credentials or paid services. Review fork changes as text first, including changes to the checkers themselves. Use a disposable environment with no tokens, user data, network or privileged mounts. Never let a fork write trusted caches or supply executable release artifacts. Keep private proof out of logs. Run [privacy checks](../../SECURITY.md) and a redacted scanner on both changes and history. Check dependency advisories manually when hosted alerts are unavailable. Without private reporting, pause sensitive intake until the owner confirms a restricted route.

Any hosted proposal needs separate owner review of billing, quotas, runner trust, permissions and retention. Default to read-only contents, no secrets, no privileged pull request context, no shared self-hosted runner for forks, bounded runtime and concurrency. Pin reviewed actions by full commit. Separate publication from testing and require manual approval and short-lived scoped credentials. Recheck settings after permission changes. No automation here grants publication authority.
