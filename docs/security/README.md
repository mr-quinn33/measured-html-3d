# Security review and patch procedure

Use the [private reporting route](../../SECURITY.md) for suspected vulnerabilities. Keep the report and all reproductions restricted to the reporter and maintainers handling it.

## What crosses each boundary

| Entry point | Exposure | Review before use |
| --- | --- | --- |
| Scene JavaScript and toolkit sources | Build, check and GLB export execute the design. Browser rendering runs it again. A VM context cannot contain a hostile program or reliably bound resource use. | Read the code and its origin first. Decline unknown code. For approved investigation use disposable, resource-limited, offline isolation without credentials, personal files or writable host mounts. |
| HTML and embedded assets | Pages contain readable source and may include the full PNG, JPEG or WebP reference, including metadata. A hashed script policy limits script loading within an intact template. | Verify origin separately. Anyone replacing the page can replace the policy. Inspect pixels and metadata, remove private material before building and check permission to redistribute. |
| Audit, extract and fit | Audit compares the page to this toolkit template without running the supplied scene. Extraction can recover code even when an older template differs. Fit reads measurement JSON. | Bound input sizes and inspect results as data. A match says nothing about design intent. Keep recovered JS inert until reviewed. Measurements can reveal a confidential design. |
| Output paths | Init and extract write JS. Build writes HTML and export writes GLB. Example regeneration, preview and release write multiple files. | Use a fresh directory under your control. Check parent paths and links. Keep inputs separate and back up existing work before using `--force` or example replacement. Review exports before importing them elsewhere. |
| Preview and reports | Preview loads a local driver and launches a browser on the page. Screenshots, console diagnostics and JSON reports can expose designs, filenames and device details. | Verify module resolution in the working directory, optional module paths and browser executable. A browser test can execute arbitrary code. Review logs and images privately and share only synthetic, redacted evidence. |
| Development and automation | The standalone toolkit needs no installed npm packages. Local tests, optional validation libraries, Git hooks, Python packaging and subprocesses run with the operator's access. | Inspect checkout changes, scripts, dependencies, executable search paths and environment overrides first. Run fork checks without secrets or elevated permissions. Require separate owner review before enabling hosted CI, granting tokens or publishing artifacts. |

## Handling a report

1. In the private advisory, record affected versions, entry point, prerequisites, impact, exposure and a minimal synthetic reproduction. Ask privately for missing facts. Restrict access and coordinate any urgent containment with the owner.
2. Distinguish expected execution of a trusted design from a failure of a documented boundary. Review source first. Reproduce only with safe synthetic inputs in isolation. Record the affected range and severity rationale, or explain privately why the report could not be confirmed.
3. Agree privately on mitigation, review participants, disclosure timing and attribution with the reporter. Prepare a private patch, a regression that fails before the fix and passes after it, and a normal-use control. Keep identifying details and exploit material out of public tests and logs.
4. Have a second reviewer check scope and compatibility. Update patch metadata, rebuild affected examples and run tests, privacy scans and local packaging in a clean checkout. Verify all four ZIP inventories and checksums against the reviewed revision. Test an extracted skill and the project with the regression and control. Stop on any mismatch.
5. Obtain explicit owner approval before publication. Coordinate the fixed archives and advisory with affected versions, impact, workaround, upgrade instructions and any required page regeneration. Confirm the published checksums before closing privately. If a build is defective, flag it, withhold distribution and revert only to a verified unaffected version. Keep the advisory current if risk changes.
