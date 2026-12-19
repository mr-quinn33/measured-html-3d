"""Create material assets for a fresh measured_import result (editor only)."""
import hashlib
from pathlib import Path
import tempfile

from measured_import import validate, check_empty, require


def plan(bundle):
    doc = bundle["gltf"]
    data = bundle["binary"]
    materials, images, warnings = {}, {}, []
    known = {item["sha256"] for item in bundle["manifest"]["images"]}

    def lookup(table, index):
        entries = doc[table]
        require(type(index) is int and 0 <= index < len(entries), "Invalid image reference")
        entry = entries[index]
        require(isinstance(entry, dict), "Invalid image entry")
        return entry

    def image(role, ref):
        if ref is None:
            return None
        try:
            texture = lookup("textures", ref["index"])
            index = texture["source"]
            entry = lookup("images", index)
            view = lookup("bufferViews", entry["bufferView"])
            offset = view.get("byteOffset", 0)
            length = view["byteLength"]
            require(type(offset) is int and type(length) is int and 0 <= offset < offset+length <= len(data),
                    "Invalid image range")
            png = data[offset:offset+length]
            if not png.startswith(b"\x89PNG\r\n\x1a\n") or hashlib.sha256(png).hexdigest() not in known:
                raise ValueError("Invalid PNG")
            sampler = lookup("samplers", texture["sampler"])
            key = (role, index, sampler["wrapS"], sampler["wrapT"])
            images[key] = png
            return key
        except (IndexError, KeyError, TypeError, ValueError):
            warnings.append(f"Material {i} missing or invalid {role} image. Using factor only.")
            return None

    for i, material in enumerate(doc["materials"]):
        pbr = material["pbrMetallicRoughness"]
        mode = material.get("alphaMode", "OPAQUE")
        require(mode in ("OPAQUE", "MASK", "BLEND"), "Unknown alpha mode")
        maps = dict(Base=image("Base", pbr.get("baseColorTexture")),
                    ORM=image("ORM", pbr.get("metallicRoughnessTexture")),
                    Normal=image("Normal", material.get("normalTexture")),
                    Glow=image("Glow", material.get("emissiveTexture")))
        materials[i] = dict(maps=maps, mode=mode, cutoff=material.get("alphaCutoff", .5),
                            double=material.get("doubleSided", False),
                            base=pbr.get("baseColorFactor", [1]*4),
                            rough=pbr.get("roughnessFactor", 1), metal=pbr.get("metallicFactor", 1),
                            glow=material.get("emissiveFactor", [0]*3))
    parts = {}
    for node in doc["nodes"][1:]:
        if "mesh" in node:
            primitive, = doc["meshes"][node["mesh"]]["primitives"]
            parts[node["extras"]["sourceId"]] = primitive["material"]
    require(set(parts.values()) <= materials.keys(), "Invalid slot")
    return materials, images, parts, warnings


def _textures(u, tools, folder, images):
    comp = u.TextureCompressionSettings
    address = u.TextureAddress
    textures = {}
    with tempfile.TemporaryDirectory(dir=u.Paths.convert_relative_path_to_full(u.Paths.project_intermediate_dir())) as tmp:
        tasks = {}
        for i, (key, png) in enumerate(images.items()):
            file = Path(tmp) / f"T_{key[0]}_{i:03}.png"
            file.write_bytes(png)
            task = u.AssetImportTask()
            task.filename = str(file)
            task.destination_path = folder
            task.automated = True
            task.replace_existing = False
            task.save = False
            tasks[key] = task
        if tasks:
            tools.import_asset_tasks(list(tasks.values()))
        for key, task in tasks.items():
            role, _, s, t = key
            tex, = task.get_objects()
            require(isinstance(tex, u.Texture2D), "Texture import failed")
            tex.set_editor_property("compression_settings", {
                "Normal": comp.TC_NORMALMAP, "ORM": comp.TC_MASKS
            }.get(role, comp.TC_DEFAULT))
            tex.set_editor_property("srgb", role in ("Base", "Glow"))
            tex.set_editor_property("flip_green_channel", role == "Normal")
            for axis, wrap in (("address_x", s), ("address_y", t)):
                tex.set_editor_property(axis, address.TA_CLAMP if wrap == 33071 else address.TA_WRAP)
            require(u.EditorAssetLibrary.save_loaded_asset(tex, False), "Texture save failed")
            textures[key] = tex
    return textures


def _master(u, mat, spec, textures):
    edit = u.MaterialEditingLibrary
    prop = u.MaterialProperty
    mode = spec["mode"]
    if mode == "MASK":
        mat.set_editor_property("blend_mode", u.BlendMode.BLEND_MASKED)
        mat.set_editor_property("opacity_mask_clip_value", spec["cutoff"])
    elif mode == "BLEND":
        mat.set_editor_property("blend_mode", u.BlendMode.BLEND_TRANSLUCENT)
    mat.set_editor_property("two_sided", spec["double"])
    sampler = u.MaterialSamplerType
    maps = {}
    for role, key in spec["maps"].items():
        if key is None:
            continue
        sample = edit.create_material_expression(mat, u.MaterialExpressionTextureSampleParameter2D)
        sample.set_editor_property("parameter_name", role)
        sample.set_editor_property("texture", textures[key])
        sample.set_editor_property("sampler_type", {
            "ORM": sampler.SAMPLERTYPE_MASKS, "Normal": sampler.SAMPLERTYPE_NORMAL
        }.get(role, sampler.SAMPLERTYPE_COLOR))
        maps[role] = sample

    def bind(name, factor, role, channel, output):
        vector = isinstance(factor, list)
        kind = u.MaterialExpressionVectorParameter if vector else u.MaterialExpressionScalarParameter
        param = edit.create_material_expression(mat, kind)
        param.set_editor_property("parameter_name", name)
        param.set_editor_property("default_value", u.LinearColor(*factor, 1.) if vector else float(factor))
        final = param
        if role in maps:
            final = edit.create_material_expression(mat, u.MaterialExpressionMultiply)
            require(edit.connect_material_expressions(maps[role], channel, final, "A"), role)
            require(edit.connect_material_expressions(param, "", final, "B"), name)
        require(edit.connect_material_property(final, "", output), name)

    bind("Tint", spec["base"][:3], "Base", "", prop.MP_BASE_COLOR)
    bind("Emission", spec["glow"], "Glow", "", prop.MP_EMISSIVE_COLOR)
    bind("Roughness", spec["rough"], "ORM", "G", prop.MP_ROUGHNESS)
    bind("Metallic", spec["metal"], "ORM", "B", prop.MP_METALLIC)
    if "ORM" in maps:
        require(edit.connect_material_property(maps["ORM"], "R", prop.MP_AMBIENT_OCCLUSION), "AO")
    if "Normal" in maps:
        require(edit.connect_material_property(maps["Normal"], "", prop.MP_NORMAL), "Normal")
    if mode != "OPAQUE":
        bind("Alpha", spec["base"][3], "Base", "A", prop.MP_OPACITY_MASK if mode == "MASK" else prop.MP_OPACITY)
    edit.layout_material_expressions(mat)
    errors = edit.recompile_material(mat)
    require(not errors, f"Material compile failed {errors}")
    require(u.EditorAssetLibrary.save_loaded_asset(mat, False), "Master save failed")


def apply_materials(result):
    """Assign unique per-part instances before saving the new level."""
    import unreal as u
    validate(result["destination"])
    folder = result["destination"] + "/Materials"
    check_empty(folder, u.Paths.convert_relative_path_to_full(u.Paths.project_content_dir()))
    if u.EditorAssetLibrary.does_directory_exist(folder):
        raise FileExistsError(folder)
    specs, images, parts, warnings = plan(result["bundle"])
    require(parts.keys() <= result["actors"].keys(), "Missing actors")
    for warning in warnings:
        u.log_warning(warning)
    tools = u.AssetToolsHelpers.get_asset_tools()
    textures = _textures(u, tools, folder, images)
    masters, instances = {}, {}
    for i, spec in specs.items():
        mat = tools.create_asset(f"M_{i:03}", folder, u.Material, u.MaterialFactoryNew())
        _master(u, mat, spec, textures)
        masters[i] = mat
    for i, (key, index) in enumerate(parts.items()):
        inst = tools.create_asset(f"MI_{i:04}", folder, u.MaterialInstanceConstant, u.MaterialInstanceConstantFactoryNew())
        u.MaterialEditingLibrary.set_material_instance_parent(inst, masters[index])
        require(u.EditorAssetLibrary.save_loaded_asset(inst, False), "Instance save failed")
        result["actors"][key].static_mesh_component.set_material(0, inst)
        instances[key] = inst
    return dict(masters=masters, instances=instances, textures=textures, warnings=warnings)
