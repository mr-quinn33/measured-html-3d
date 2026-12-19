"""Optional local Blender profiles for trusted measured asset v1 packages."""

import hashlib
import json
import pathlib
import re
import struct

import bpy


def require(condition, message):
    if not condition:
        raise ValueError(message)


def read_source(source):
    data = source.read_bytes()
    if data.startswith(b"glTF"):
        length, kind = struct.unpack_from("<I4s", data, 12)
        require(kind == b"JSON", "Missing GLB JSON")
        doc = json.loads(data[20:20 + length])
    else:
        doc = json.loads(data)
    for item in doc.get("images", []) + doc.get("buffers", []):
        if "uri" in item:
            uri = item["uri"]
            require(re.fullmatch(r"(?:textures/)?[A-Za-z0-9_-]+\.(?:png|bin)", uri),
                    "Expected local portable sidecar")
            file = source.parent / uri
            require(file.is_file() and file.resolve() == file and not file.is_symlink()
                    and not file.parent.is_symlink(), "Missing or redirected sidecar")
    require(not doc.get("skins") and not doc.get("extensionsRequired"), "Expected rigid portable data")
    return doc, hashlib.sha256(data).hexdigest()


def prepare_scene(source, profile, doc):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.unit_settings.system = "METRIC"
    scene.render.fps = 30
    scene.frame_start = 0
    require(bpy.ops.import_scene.gltf(filepath=str(source)) == {"FINISHED"}, "glTF import failed")
    if profile == "rigid":
        require(len(bpy.data.actions) == 1, "Rigid profile requires exactly one clip")
        start, end = bpy.data.actions[0].frame_range
        require(start == 0 and 0 < end <= 18000 and abs(end - round(end)) < 0.001,
                "Expected a zero-based clip ending on a 30 fps frame within ten minutes")
        scene.frame_end = round(end)
    scene.frame_set(0)
    parts = []
    objects = [o for o in scene.objects if o.type in {"MESH", "EMPTY"}]
    ids = {o: o.get("sourceId", o.name) for o in objects}
    require(len(set(ids.values())) == len(ids), "Repeated source ID")
    for obj in objects:
        if obj.type == "MESH":
            mats = [slot.material for slot in obj.material_slots]
            if obj.data.users > 1:
                obj.data = obj.data.copy()
            for slot, mat in zip(obj.material_slots, mats):
                slot.link = "DATA"
                slot.material = mat
        obj.name = ids[obj]
        parts.append(dict(id=ids[obj], name=obj.name, parent=ids.get(obj.parent),
                          mesh=obj.data.name if obj.data else None,
                          slots=[slot.name for slot in obj.material_slots]))
    expected = {n["extras"]["sourceId"] for n in doc["nodes"] if "sourceId" in n.get("extras", {})}
    require(expected and expected.issubset(ids.values()), "Missing measured source IDs")
    return scene, parts


def textures(doc, directory):
    records = []
    for i, spec in enumerate(doc.get("images", [])):
        image = bpy.data.images.get(spec["name"])
        require(image and image.packed_file, "Missing baked image " + spec["name"])
        data = image.packed_file.data
        require(data.startswith(b"\x89PNG\r\n\x1a\n"), "Expected PNG")
        path = directory / f"map{i}.png"
        path.write_bytes(data)
        image.filepath_raw = str(path)
        records.append(dict(name=spec["name"], file=path.name, sha256=hashlib.sha256(data).hexdigest()))
    return records


def combine(scene):
    meshes = [o for o in scene.objects if o.type == "MESH"]
    bpy.ops.object.select_all(action="DESELECT")
    for obj in meshes:
        transform = obj.matrix_world.copy()
        obj.animation_data_clear()
        obj.parent = None
        obj.matrix_world = transform
        obj.select_set(True)
    bpy.context.view_layer.objects.active = meshes[0]
    if len(meshes) > 1:
        require(bpy.ops.object.join() == {"FINISHED"}, "Join failed")
    meshes[0].name = "Combined"
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)


def export(source, target, profile):
    doc, digest = read_source(source)
    scene, parts = prepare_scene(source, profile, doc)
    images = textures(doc, target.parent)
    combined = profile == "combined"
    rigid = profile == "rigid"
    losses = ["Material graphs, masks, double-sided flags and normal conventions need target mapping.",
              "Shared meshes can become unique. Tangents regenerated from UV0. Viewer controls omitted."]
    if not rigid:
        losses.append("Only the first pose is retained.")
    if combined:
        combine(scene)
        losses.append("One origin at world zero. Source hierarchy, individual pivots and instance identity lost.")

    # The built-in exporter writes a workstation path even in RELATIVE mode.
    # Limit both media fields to the adjacent file for this isolated invocation.
    from io_scene_fbx import export_fbx_bin
    original = export_fbx_bin._gen_vid_path

    def adjacent(image, scene_data):
        name = pathlib.Path(image.filepath_raw).name
        require(name in {m["file"] for m in images}, "Unmapped image")
        return name, name

    export_fbx_bin._gen_vid_path = adjacent
    try:
        result = bpy.ops.export_scene.fbx(
            filepath=str(target), object_types={"MESH"} if combined else {"MESH", "EMPTY"},
            axis_forward="-Z", axis_up="Y", global_scale=1, apply_unit_scale=True,
            apply_scale_options="FBX_SCALE_UNITS", use_tspace=True, mesh_smooth_type="FACE",
            bake_anim=rigid, bake_anim_use_nla_strips=False, bake_anim_use_all_actions=False,
            bake_anim_simplify_factor=0, bake_anim_step=1, path_mode="RELATIVE")
        require(result == {"FINISHED"}, "FBX export failed")
    finally:
        export_fbx_bin._gen_vid_path = original
    binary = target.read_bytes()
    require(str(target.parent).encode() not in binary, "Staging path in FBX")
    return dict(sourceSha256=digest, fbxSha256=hashlib.sha256(binary).hexdigest(),
                parts=parts, images=images, materials=doc.get("materials", []),
                textures=doc.get("textures", []), samplers=doc.get("samplers", []), losses=losses,
                frames=[0, scene.frame_end] if rigid else [0], fps=30, unitScaleFactor=100,
                forward="-Z", up="Y")
