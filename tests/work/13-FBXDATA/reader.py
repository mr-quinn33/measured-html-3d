"""Run Blender 5.2 in background with -- followed by relocated fixture folders."""
import bpy
import hashlib
import json
import math
import pathlib
import sys


def near(actual, expected):
    print(tuple(actual), "expected", expected)
    assert math.dist(actual, expected) < 1e-6


def inspect(path):
    report = json.loads((path / "report.json").read_text())
    result = report["result"]
    for texture in result["textures"]:
        sampler = result["samplers"][texture["sampler"]]
        assert {"wrapS", "wrapT"} <= sampler.keys()
    fbx = path / "scene.fbx"
    assert hashlib.sha256(fbx.read_bytes()).hexdigest() == result["fbxSha256"]
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.render.fps = 30
    assert bpy.ops.wm.fbx_import(filepath=str(fbx)) == {"FINISHED"}
    scene.frame_set(1)
    objects = scene.objects
    print("READ", path.name, len(objects), "objects", len(bpy.data.images), "bound images")
    for item in result["images"]:
        assert hashlib.sha256((path / item["file"]).read_bytes()).hexdigest() == item["sha256"]
    assert len(bpy.data.images) >= 2
    for image in bpy.data.images:
        file = pathlib.Path(bpy.path.abspath(image.filepath))
        assert file.resolve().parent == path and file.exists() and image.size[0] > 0
    if report["profile"] == "combined":
        assert len(objects) == 1 and len(objects["Combined"].material_slots) == 3
        near(objects["Combined"].matrix_world.translation, (0, 0, 0))
        return
    assert len(objects) == len(result["parts"])
    for part in result["parts"]:
        obj = objects[part["name"]]
        assert (obj.parent.name if obj.parent else None) == part["parent"], part
        assert [slot.name for slot in obj.material_slots] == part["slots"], part
    if "rule" in objects:
        rule = objects["rule"]
        corners = [rule.matrix_world @ v.co for v in rule.data.vertices]
        near([max(c) - min(c) for c in zip(*corners)], (0.2, 0.02, 0.01))
        near(objects["hinge"].matrix_world.translation, (0.02, 0.06, 0.03))
        near(objects["arm"].matrix_world.translation, (0.04, 0.06, 0.03))
        return
    moving = report["profile"] == "rigid"
    assert bool(bpy.data.actions) == moving
    if moving:
        assert tuple(bpy.data.actions[0].frame_range) == (1, 61)
    guard = objects["guard"].matrix_world.copy()
    for frame in (1, 16, 31, 46, 61):
        scene.frame_set(frame)
        rotor = objects["rotor"]
        near(rotor.matrix_world.translation, (0, 0, 0.206))
        for a, b in zip(guard, objects["guard"].matrix_world):
            assert math.dist(a, b) < 1e-6
        angle = math.degrees(rotor.matrix_local.to_euler().y)
        expected = 11 + (frame - 1) * 6.4 if moving else 11
        print(frame, angle, "expected modulo 360", expected)
        assert abs(math.remainder(angle - expected, 360)) < 0.01


folders = sys.argv[sys.argv.index("--") + 1:]
assert folders
for folder in folders:
    inspect(pathlib.Path(folder).resolve())
print("PASS", len(folders))
