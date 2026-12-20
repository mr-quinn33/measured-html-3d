# Security and privacy

## Supported versions

Security fixes target the latest 1.0.x patch of the skill and project. Local candidates remain under review. Report findings against the exact candidate commit privately. Include the generator version when reporting a problem in a standalone page. Existing copies stay unchanged when you upgrade. Review the source and regenerate affected pages with the fixed toolkit. We make no backport commitment for older snapshots.

## Report a problem privately

Use [GitHub private vulnerability reporting](https://github.com/mr-quinn33/measured-html-3d/security/advisories/new). Include the affected version or commit, component, expected behavior and a minimal example with synthetic data. Redact paths, account details, tokens and private assets. Keep sensitive reports out of public issues and pull requests.

If a credential has been published, revoke or rotate it immediately with the provider. Removing a file or rewriting history cannot invalidate a credential or recall existing copies. See [GitHub’s sensitive data removal guidance](https://docs.github.com/en/authentication/keeping-your-account-and-data-secure/removing-sensitive-data-from-a-repository).

If the private form is unavailable, keep the details private and retry later. Do not attach original customer files. Maintainers coordinate impact assessment, fixes, disclosure timing and optional credit in the private advisory. There is no guaranteed response or release date. See the [security review and patch procedure](docs/security/README.md).

## Trust boundaries

- Treat designs as executable programs. Review them and the project before running build, check, GLB export, views, maps, tests or example generation. This includes export dry runs and designs recovered from matching HTML. Node’s [VM module](https://nodejs.org/api/vm.html) provides no security isolation. Never run untrusted designs with access to personal files, credentials or a privileged CI environment.
- Treat generated HTML as an application. The viewer embeds its design source and any supplied comparison image. Leave private references out. The script hashes in new builds restrict extra inline scripts. Anyone who can replace the entire HTML can also replace its policy.
- Audit checks template reproducibility. Extraction reads source text. Neither operation proves a scene is trustworthy. Preview executes the page in a browser. Review the local browser driver and its installation directory first.
- Choose a trusted local output parent for exports. Avoid untrusted simultaneous writers. Output checksums detect byte changes against a known manifest. They do not identify who created the files. Review SVG as active content before opening files from others.
- Keep proof directories, screenshots, diagnostics, local configuration and original assets private. Inspect images for visible personal information as well as metadata. Publish only reviewed artifacts.

## Before sharing changes

1. Check your repository’s author and committer identities. Use your [GitHub no-reply address](https://docs.github.com/en/account-and-profile/reference/email-addresses-reference) for private email. Set it locally before committing. Review author and co-author fields too.
2. Review the exact staged diff, including binary and generated files. Run `npm run privacy` in a Git checkout with Python 3.10 or newer. This checks common credential patterns, emails, machine paths and private artifacts in the index and reachable history. Findings identify an object and category without logging the matched value. Run a dedicated secret scanner with redaction as a second check.
3. Use `npm run release` in a clean checkout for distribution. Its file allowlist and privacy checks apply to all four packages. Review the resulting members and verify their checksums before uploading. Local Git hooks are specific to each checkout.

These checks are conservative and can miss unknown secrets, encoded content and information displayed in images. They do not assess the behavior of arbitrary programs.
