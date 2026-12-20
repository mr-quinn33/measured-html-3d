# Offline object and value join

From the project root run `node tests/skill/asset-workflow/check.mjs THREE_ROOT ESBUILD_BINARY NEW_DIRECTORY`. This optional host rehearsal uses local Three.js with OBJLoader, esbuild, Playwright and Chromium as in the [existing page check](../existing-page/README.md). No extra packages are needed for the default skill.

The synthetic OBJ and readings are original project fixtures under the project license. Their inclusion in the example is permitted. The test bundles the local Three.js license with the page. Only trusted fixture code and inputs are used. The controlled file substitution and HTML assembly are specific to this test.

The Y-up survey is in cm. Positive X is east. An instrumented copy checks metre bounds and rejects a tenfold east height error. In the ordinary relocated page, click both markers at 800 and 375 pixels wide. Expect West 12 °C and East 18 °C even though the records are stored east first. Confirm both markers fit without scrolling. The missing OBJ case keeps only readings and warns that placement and scale are unverified.
