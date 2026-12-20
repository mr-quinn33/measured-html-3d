# Hand over one page

1. Review what travels with the file. The embedded design is readable and executable. Check comments, strings, overlays and metadata for private inputs, machine paths, credentials, logs and debugging controls. Omit comparison images unless authorized. Rebuild from reviewed source after any change.
2. Run `node "$SKILL_DIR/scripts/html3d.mjs" audit scene.html` on the finished kit page. Check the digest and reference flag. A template match alone establishes neither trust nor visual quality. Extract into a fresh file with `extract scene.html recovered.js`. Inspect it before executing it. For a trusted design, rebuild to a new name with the same kit and authorized inputs. Investigate any unexpected difference.
3. Copy only the final HTML under a new name into an empty directory. Open it offline from disk in a fresh WebGL 2 browser context. Check for errors and dependency requests. Inspect the first frame before touching anything. Change camera, exercise the visible control through its full range, then reverse it. Compare the subject with the expected positions. Repeat at phone width. Keep [review evidence](testing.md) separate.
4. Link the exact tested HTML first. Give the shortest useful controls, any assumption that affects use and what you verified. Keep editable files locally for follow-up. If a check fails, repair the source and repeat it before delivery, or identify the remaining defect explicitly.

**Example after browser verification**

Open the desk light in a WebGL 2 browser. Select **Side**, then **Fold flat**. **Unfold** restores the previous angle. I assumed a 33 cm arm and checked the folding motion offline in Chrome.

**If only the audit ran**

The file passed the kit packaging check. I could not verify rendering or the controls in a browser.
