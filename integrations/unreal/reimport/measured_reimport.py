"""Non-destructive, selective geometry updates for measured_import assemblies."""
import hashlib
import json
from pathlib import Path
import tempfile

from measured_import import read_bundle, validate, check_empty, geometry, require


def signatures(bundle):
    doc, binary = bundle["gltf"], bundle["binary"]
    nodes = doc["nodes"]
    ids = [None] + [n["extras"]["sourceId"] for n in nodes[1:]]
    parents = {child: ids[i] for i, n in enumerate(nodes) for child in n.get("children", [])}

    def digest(value):
        return hashlib.sha256(json.dumps(value, sort_keys=True, allow_nan=False).encode()).hexdigest()

    def stream(index):
        acc = doc["accessors"][index]
        view = doc["bufferViews"][acc["bufferView"]]
        start = view.get("byteOffset", 0) + acc.get("byteOffset", 0)
        width = {"VEC3": 3, "VEC4": 4, "VEC2": 2, "SCALAR": 1}[acc["type"]]
        size = width * {5123: 2, 5125: 4, 5126: 4}[acc["componentType"]]
        end = start + acc["count"] * size
        require(view.get("byteStride", size) == size and 0 <= start < end <= len(binary), "Packed data required")
        return [acc["componentType"], acc["type"], hashlib.sha256(binary[start:end]).hexdigest()]

    context = digest([nodes[0]["scale"], doc["materials"], doc.get("samplers"),
                      doc.get("textures"), bundle["manifest"]["images"],
                      doc.get("animations"), [[stream(s[k]) for k in ("input", "output")]
                      for clip in doc.get("animations", []) for s in clip["samplers"]]])
    rows = {}
    for idx, node in enumerate(nodes[1:], 1):
        mesh = slot = None
        if "mesh" in node:
            primitive, = doc["meshes"][node["mesh"]]["primitives"]
            slot = primitive["material"]
            mesh = digest([stream(primitive["indices"]),
                           {k: stream(v) for k, v in primitive["attributes"].items()}])
        rows[ids[idx]] = dict(mesh=mesh, frame=digest([parents[idx], slot, node["translation"],
                                                       node["rotation"], node["scale"]]))
    return dict(context=context, rows=rows)


def _paths(actor):
    mesh = actor.static_mesh_component.static_mesh
    return [actor.get_path_name(), mesh.get_path_name() if mesh else None]


def track(result):
    """Call once after initial setup and map save. Keep the JSON with that map."""
    state = signatures(result["bundle"])
    state["destination"] = result["destination"]
    state["assets"] = {key: _paths(actor) for key, actor in result["actors"].items()}
    require(state["assets"].keys() == state["rows"].keys(), "Incomplete actor set")
    return state


def compare(before, after):
    old, new = before["rows"], after["rows"]
    common = old.keys() & new.keys()
    return dict(added=sorted(new.keys()-old.keys()), removed=sorted(old.keys()-new.keys()),
                conflicts=sorted(k for k in common if old[k]["frame"] != new[k]["frame"]),
                changed=sorted(k for k in common if old[k]["mesh"] != new[k]["mesh"]),
                context_changed=before["context"] != after["context"])


def preview(state, actors, folder):
    report = compare(state, signatures(read_bundle(folder)))
    report["local_conflicts"] = sorted(k for k, pair in state["assets"].items()
                                       if k not in actors or _paths(actors[k]) != pair)
    return report


def _stage(destination, bundle, keys):
    import unreal as ue
    validate(destination)
    check_empty(destination, ue.Paths.convert_relative_path_to_full(ue.Paths.project_content_dir()))
    if ue.EditorAssetLibrary.does_directory_exist(destination):
        raise FileExistsError(destination)
    doc = bundle["gltf"]
    indices = [doc["nodes"][bundle["manifest"]["idMap"][k]]["mesh"] for k in keys]
    unique = list(dict.fromkeys(indices))
    subset = dict(doc, meshes=[doc["meshes"][i] for i in unique])
    meshes = {}
    with tempfile.TemporaryDirectory(dir=ue.Paths.convert_relative_path_to_full(ue.Paths.project_intermediate_dir())) as temp:
        file = Path(temp) / "Parts.glb"
        file.write_bytes(geometry(dict(bundle, gltf=subset)))
        task = ue.AssetImportTask()
        task.filename = str(file)
        task.destination_path = destination
        task.automated = True
        task.replace_existing = False
        task.save = False
        ue.AssetToolsHelpers.get_asset_tools().import_asset_tasks([task])
        for mesh in task.get_objects():
            if isinstance(mesh, ue.StaticMesh):
                name = mesh.get_name()
                i = 0 if len(unique) == 1 else int(name.split("Part_")[1][:4])
                require(i not in meshes, "Duplicate mesh")
                meshes[i] = mesh
    require(set(meshes) == set(range(len(unique))), "Unexpected geometry import")
    for mesh in meshes.values():
        ue.get_editor_subsystem(ue.StaticMeshEditorSubsystem).remove_collisions(mesh)
        require(ue.EditorAssetLibrary.save_loaded_asset(mesh, False), "Geometry save failed")
    return {key: meshes[unique.index(i)] for key, i in zip(keys, indices)}


def update(state, actors, folder, selected, destination, verify=None):
    """Return a new state only on success. Keep the prior saved map for recovery."""
    bundle = read_bundle(folder)
    after = signatures(bundle)
    report = compare(state, after)
    keys = sorted(set(selected))
    require(not report["context_changed"] and not report["added"] and not report["removed"]
            and not report["conflicts"], "Resolve source structure, animation or material changes separately")
    require(set(keys) <= state["rows"].keys(), "Unknown ID")
    for k in keys:
        require(k in actors and _paths(actors[k]) == state["assets"][k], f"Local asset conflict: {k}")
    keys = [k for k in keys if k in report["changed"]]
    if not keys:
        return state
    staged = _stage(destination, bundle, keys)
    result = dict(state, rows=state["rows"].copy(), assets=state["assets"].copy())
    original = []

    def assign(component, mesh, material):
        component.set_static_mesh(mesh)
        component.set_material(0, material)
        require(component.static_mesh == mesh and component.get_material(0) == material, "Assignment failed")

    try:
        for k in keys:
            component = actors[k].static_mesh_component
            original.append((component, component.static_mesh, component.get_material(0)))
            assign(component, staged[k], original[-1][2])
            result["assets"][k] = _paths(actors[k])
            result["rows"][k] = after["rows"][k]
        if verify:
            verify(result)
    except Exception:
        for record in reversed(original):
            assign(*record)
        raise
    return result
