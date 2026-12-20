# Existing renderer rehearsal

From the checkout, run `node tests/skill/existing-page/check.mjs THREE_FOLDER ESBUILD_EXECUTABLE NEW_DIRECTORY` with a trusted local Three.js installation, native esbuild executable and the optional Playwright and Chromium configuration. Tested with Three.js r187 and esbuild 0.28.2. These are fixture prerequisites only. No third-party bundles are checked in.

The fixture creates a small Three.js lift with an existing button and a demand-driven redraw. The edit adds a displacement readout using the host scene graph. A parent scale makes local travel differ from world travel. A deliberately local-only readout must fail. The original and revised pages are each opened alone under a different filename. Keep the generated artifacts local.
