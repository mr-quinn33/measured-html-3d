"""Import trusted Measured GLB packages in a clean Unreal editor level."""

import hashlib
import json
import math
import re
import struct
from pathlib import Path


def require(value, issue):
    if not value:
        raise ValueError(issue)


def read_bundle(folder):
    folder = Path(folder)
    meta = json.loads((folder / "manifest.json").read_text("utf-8"))
    raw = (folder / "scene.glb").read_bytes()
    record, = [f for f in meta["files"] if f["path"] == "scene.glb"]
    require(meta["version"] == 1 and meta["format"] == "glb" and meta["up"] == "Y"
            and record["bytes"] == len(raw) and record["sha256"] == hashlib.sha256(raw).hexdigest(),
            "Expected unmodified GLB and v1 manifest")
    magic, version, size, count, kind = struct.unpack_from("<4sIII4s", raw)
    require((magic, version, size, kind) == (b"glTF", 2, len(raw), b"JSON"), "Invalid GLB")
    doc = json.loads(raw[20:20+count])
    length, kind = struct.unpack_from("<I4s", raw, 20+count)
    binary = raw[28+count:]
    require(length == len(binary) and kind == b"BIN\0" and len(doc["buffers"]) == 1
            and not any("uri" in i for i in doc["buffers"] + doc.get("images", [])), "Embedded data only")
    nodes = doc["nodes"]
    scale = meta["metresPerUnit"]
    q = math.sqrt(.5)
    require(0 < scale < 100 and nodes[0]["scale"] == [scale]*3
            and math.dist(nodes[0]["rotation"], [-q, 0, 0, q]) < 1e-6
            and not any(nodes[0].get("translation", [])), "Unexpected World frame")
    ids = [n["extras"]["sourceId"] for n in nodes[1:]]
    require(len(set(ids)) == len(ids) and meta["idMap"] == dict(zip(ids, range(1, len(nodes)))),
            "Duplicate ID or manifest mismatch")
    children = []
    for index, node in enumerate(nodes):
        for child in node.get("children", []):
            require(index < child < len(nodes), "Expected parent-first tree")
            children.append(child)
        require("matrix" not in node and 0 <= node.get("mesh", 0) < len(doc["meshes"]), "Unsupported node")
    require(sorted(children) == list(range(1, len(nodes))), "Missing or duplicate parent")
    return dict(manifest=meta, gltf=doc, binary=binary)


def geometry(bundle):
    # Strip all references to external content. Feed Interchange one node per
    # unique mesh in glTF metres. The translator handles the Y/Z exchange.
    import copy
    src = copy.deepcopy(bundle["gltf"])
    data = bytearray(bundle["binary"])
    factor = bundle["manifest"]["metresPerUnit"]
    nodes, meshes, seen = [], [], set()
    for i, mesh in enumerate(src["meshes"]):
        name = f"Part_{i:04}"
        prim, = mesh["primitives"]
        nodes.append(dict(name=name, mesh=i))
        meshes.append(dict(name=name, primitives=[dict(attributes=prim["attributes"], indices=prim["indices"])]))
        for key in ("POSITION", "NORMAL", "TANGENT"):
            index = prim["attributes"].get(key)
            if index is None or index in seen:
                continue
            seen.add(index)
            acc = src["accessors"][index]
            view = src["bufferViews"][acc["bufferView"]]
            stride = 16 if key == "TANGENT" else 12
            require(acc["componentType"] == 5126 and view.get("byteStride", stride) == stride,
                    "Expected tightly packed float vectors")
            offset = view.get("byteOffset", 0) + acc.get("byteOffset", 0)
            k = factor if key == "POSITION" else 1
            for start in range(offset, offset + stride*acc["count"], stride):
                x, y, z = struct.unpack_from("<3f", data, start)
                struct.pack_into("<3f", data, start, x*k, z*k, -y*k)
            if key == "POSITION":
                low, high = acc["min"], acc["max"]
                acc["min"] = [k*low[0], k*low[2], -k*high[1]]
                acc["max"] = [k*high[0], k*high[2], -k*low[1]]
    output = {k: src[k] for k in ("asset", "buffers", "bufferViews", "accessors")}
    output.update(nodes=nodes, meshes=meshes, scenes=[dict(nodes=list(range(len(nodes))))], scene=0)
    head = json.dumps(output, allow_nan=False).encode()
    head += b" " * (-len(head) % 4)
    return (struct.pack("<4sIII4s", b"glTF", 2, 28+len(head)+len(data), len(head), b"JSON")
            + head + struct.pack("<I4s", len(data), b"BIN\0") + data)


def validate(destination):
    for segment in destination.split("/"):
        require(not re.fullmatch(r"CON|PRN|AUX|NUL|(?:COM|LPT)[0-9]", segment, re.I),
                "Reserved Windows device name")
    require(re.fullmatch(r"/Game(?:/[A-Za-z][A-Za-z0-9_]{0,39}){1,4}", destination), "Unsafe content folder")


def check_empty(destination, root):
    here = Path(root)
    for segment in destination.split("/")[2:]:
        require(not here.is_symlink() and not (getattr(here.stat(), "st_file_attributes", 0) & 1024), "Redirected folder")
        matches = [p for p in here.iterdir() if p.stem.casefold() == segment.casefold()]
        if not matches:
            return
        if len(matches) != 1 or matches[0].name != segment or not matches[0].is_dir():
            raise FileExistsError(destination)
        here = matches[0]
    raise FileExistsError(destination)


def import_bundle(folder, destination, dry_run=True):
    validate(destination)
    bundle = read_bundle(folder)
    result = dict(bundle=bundle, destination=destination, actors={}, meshes={})
    if dry_run:
        return result
    import unreal as ue
    import tempfile
    root = ue.Paths.convert_relative_path_to_full(ue.Paths.project_content_dir())
    check_empty(destination, root)
    if ue.EditorAssetLibrary.does_directory_exist(destination):
        raise FileExistsError(destination)
    meshes = result["meshes"]
    with tempfile.TemporaryDirectory(dir=ue.Paths.convert_relative_path_to_full(ue.Paths.project_intermediate_dir())) as staging:
        file = Path(staging) / "Parts.glb"
        file.write_bytes(geometry(bundle))
        task = ue.AssetImportTask()
        task.filename = str(file)
        task.destination_path = destination + "/Meshes"
        task.automated = True
        task.replace_existing = False
        task.save = False
        ue.AssetToolsHelpers.get_asset_tools().import_asset_tasks([task])
        for asset in task.get_objects():
            if isinstance(asset, ue.StaticMesh):
                idx = int(re.search(r"Part_(\d+)", asset.get_name()).group(1))
                meshes[idx] = asset
    doc = bundle["gltf"]
    require(set(meshes) == set(range(len(doc["meshes"]))), "Interchange mesh split mismatch")
    for mesh in meshes.values():
        ue.get_editor_subsystem(ue.StaticMeshEditorSubsystem).remove_collisions(mesh)
        require(ue.EditorAssetLibrary.save_loaded_asset(mesh, False), "Cannot save mesh")
    subsystem = ue.get_editor_subsystem(ue.EditorActorSubsystem)
    keep = ue.AttachmentRule.KEEP_RELATIVE
    parents = {}
    k = bundle["manifest"]["metresPerUnit"] * 100
    for i, node in enumerate(doc["nodes"][1:], 1):
        key = node["extras"]["sourceId"]
        actor = subsystem.spawn_actor_from_class(ue.StaticMeshActor, ue.Vector())
        actor.set_actor_label(key)
        actor.static_mesh_component.set_mobility(ue.ComponentMobility.MOVABLE)
        if "mesh" in node:
            actor.static_mesh_component.set_static_mesh(meshes[node["mesh"]])
        if i in parents:
            actor.attach_to_actor(parents[i], "None", keep, keep, keep, False)
        x, y, z = node["translation"]
        a, b, c, w = node["rotation"]
        actor.set_actor_relative_transform(ue.Transform([x*k,-y*k,z*k], ue.Quat(-a,b,-c,w).rotator(), node["scale"]), False, True)
        result["actors"][key] = actor
        parents.update({child: actor for child in node.get("children", [])})
    return result


def save_map(result):
    import unreal as ue
    name = result["destination"] + "/Assembly"
    validate(result["destination"])
    root = ue.Paths.convert_relative_path_to_full(ue.Paths.project_content_dir())
    check_empty(name, root)
    if ue.EditorAssetLibrary.does_asset_exist(name):
        raise FileExistsError(name)
    world = ue.get_editor_subsystem(ue.UnrealEditorSubsystem).get_editor_world()
    require(ue.EditorLoadingAndSavingUtils.save_map(world, name), "Map save failed")
    return name
