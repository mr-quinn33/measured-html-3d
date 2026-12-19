# Native checks for the calibration pair

Use a disposable content-only Windows project with Python Editor Script,
Editor Scripting Utilities, Interchange and Sequencer Scripting. Use only
trusted local packages. Add this directory and the import, materials and
assembly helper directories to the Python path for this session. Run
`python check.py` outside Unreal to check the witness calculations.

1. Import the ruler and fan into separate new blank levels for each route.
   Use the GLB import guide and [normalized FBX procedure](FBX-usage.md).
   Select a fresh content folder for every test. Check calibrated ruler
   dimensions, axes and hinges before continuing.
2. For **each fan**, call `measure.studio(materials)` after applying materials
   and before `assemble(scene)`. The latter saves the level and Spin. The
   studio adds a 60° camera, three movable lights, nine material spheres
   and a distant spawn point to keep the default pawn out of view.
3. Restart the rendered editor per route. Reopen the saved Assembly map.
   Wait for shader compilation and streaming. For comparable lighting set
   r.EyeAdaptationQuality, r.MotionBlurQuality and r.BloomQuality to zero
   and r.AntiAliasingMethod to 1 in that session. Use `import measure`
   and `measure.capture(output)` with a new absolute output folder.
   Discard transient capture edits on exit. Inspect all six PNG files.
   Reject fallback checkerboards, hidden chart samples, static blades or
   a moving guard. The helper samples the saved sequence, checking the
   rotor-local point (8, 0, 0) cm every half second against the expected
   11° start and 192°/s rotation. Tolerance is 0.003 cm.
4. Test each map separately using the editor game mode and a Win64
   Development package containing both maps. Pass the full map path at
   startup. For a short smoke use the following options. Check the actual
   world path in the log, the captured frame and the process exit code.
   Keep profiling in a separate editor game run with
   `-csvCaptureFrames=150 -csvCompression=0`.

```text
-d3d11 -RenderOffscreen -ResX=960 -ResY=640 -windowed -NoVSync
-benchmark -fps=30 -benchmarkseconds=7 -ExecCmds="r.EyeAdaptationQuality 0,r.MotionBlurQuality 0,shot"
```

The local rehearsal used Unreal 5.8.4, D3D11, Win64 and an RTX 2080.
Both saved sequences passed five editor pose samples. Both editor game
runs and both cooked Development smoke tests reached 210 frames. These
are short startup checks. They do not establish sustained performance,
packaged motion accuracy, Shipping support or cross-platform parity.
The packaged smoke excludes CSV recording after a shutdown failure with
profiling in an earlier configuration. Preserve the complete options and
exit status when reproducing it. No engine or converter files are bundled.
