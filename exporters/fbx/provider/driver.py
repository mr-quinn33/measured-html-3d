"""Trusted local Blender entry point. Never execute paths from an asset."""
import json
import pathlib
import runpy
import sys

import bpy

stage, *args = sys.argv[sys.argv.index("--") + 1:]
stage = pathlib.Path(stage)
info = {
    "version": bpy.app.version_string,
    "build": bpy.app.build_hash.decode(),
    "gltf": hasattr(bpy.types, "Scene") and "filepath" in bpy.ops.import_scene.gltf.get_rna_type().properties,
    "fbx": sorted(set(bpy.ops.export_scene.fbx.get_rna_type().properties.keys()) & {
        "bake_anim", "apply_scale_options", "axis_forward", "axis_up", "use_tspace", "path_mode"
    }),
}
if bpy.app.version != (5, 2, 6) or not info["gltf"] or len(info["fbx"]) != 6:
    raise RuntimeError(f"Unsupported Blender or missing import/export capabilities: {info}")
if args:
    source, profile = args
    module = pathlib.Path(__file__).resolve().parents[1] / "profiles" / "export.py"
    report = runpy.run_path(str(module))["export"](pathlib.Path(source), stage / "scene.fbx", profile)
    info.update(profile=profile, result=report)
(stage / "report.json").write_text(json.dumps(info, indent=2, allow_nan=False) + "\n", encoding="utf8")
