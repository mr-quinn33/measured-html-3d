# Reopen a saved page

Keep the original bytes, filename and any supplied design together. Copy the HTML alone under a new name into a fresh local folder. Treat the page and recovered JavaScript as executable input. Read them as text first. Use a trusted installation for these two commands, which do not run the submitted design.

```sh
node "$SKILL_DIR/scripts/html3d.mjs" audit "copy.html"
node "$SKILL_DIR/scripts/html3d.mjs" extract "copy.html" recovered.js
```

Try extraction even when the template differs. Choose an unused destination. Keep the diagnosis and any recovered text private.

- **Template matches.** Compare the recovered text to the supplied design after stripping an initial UTF-8 BOM and normalizing CRLF or CR to LF. A different design may be a newer revision. Preserve both and establish which version the user wants to edit. The audit digests cover normalized text.
- **Extraction succeeds but the template differs.** Check the originating kit version and compare the complete shell, styles, controls, scripts, resources and license with a known copy. An old viewer and custom changes can produce the same warning. Preserve custom behavior in its own stack. A rebuild with the current viewer can silently drop it.
- **No recognizable source.** Keep the page intact. Inspect the host project or obtain the original design. Do not guess a reconstruction from a partial script.

A matching template can contain arbitrary author code. Review provenance, executable logic, callbacks, dynamic code and external access before opening the page, checking, building or previewing. If trust is unresolved, stop at text recovery and identify what needs review. A VM or offline browser does not make unsafe code safe.

Check the audit reference flag and inspect the design for omitted inputs. Extraction only returns the design body. A private reference, source dataset or custom resource may still be needed for the requested change. Record the gap and obtain permission before reuse or redistribution.

For a reviewed, self-contained design, build a baseline under a new name. Compare against the known original using [matched views and actions](inspection.md) before changing anything. Report whether only the text was recovered or the working page was reproduced.
