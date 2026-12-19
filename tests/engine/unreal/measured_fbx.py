"""Calibration pair only. See FBX-usage.md."""
if not __debug__:
    raise RuntimeError("Assertions required")
import hashlib, json, struct, re
from measured_import import validate, check_empty, require

def decode(folder, source):
    layout = json.loads((folder / 'layout.json').read_text())
    report = json.loads((source / 'report.json').read_text())['result']
    require(layout['source'] == report['fbxSha256'], 'Mismatched FBX report')
    require(layout['geometry'] == hashlib.sha256((folder / 'Parts.fbx').read_bytes()).hexdigest(), 'Changed geometry')
    data = bytearray()
    doc = dict(nodes=[{}], meshes=[], materials=report['materials'], textures=report['textures'], samplers=report['samplers'], images=[], bufferViews=[], accessors=[])

    def append(raw):
        i = len(doc['bufferViews'])
        doc['bufferViews'].append(dict(byteOffset=len(data), byteLength=len(raw)))
        data.extend(raw)
        return i
    for image in report['images']:
        assert re.fullmatch('map[0-9]+\\.png', image['file'])
        png = (source / image['file']).read_bytes()
        assert hashlib.sha256(png).hexdigest() == image['sha256']
        doc['images'].append(dict(bufferView=append(png)))
    ids = {}
    for (i, n) in enumerate(layout['nodes'], 1):
        ids[n['id']] = i
        n['extras'] = dict(sourceId=n['id'])
        doc['nodes'].append(n)
        if 'mesh' in n:
            assert n['mesh'] == len(doc['meshes'])
            doc['meshes'].append(dict(primitives=[dict(material=n['material'])]))
    keys = layout['keys']
    if keys:
        for (unit, fmt) in [([[i / 30] for i in range(len(keys))], '<f'), (keys, '<4f')]:
            view = append(b''.join((struct.pack(fmt, *v) for v in unit)))
            doc['accessors'].append(dict(count=len(keys), bufferView=view, componentType=5126))
        doc['animations'] = [dict(channels=[dict(sampler=0, target=dict(node=ids['rotor'], path='rotation'))], samplers=[dict(input=0, output=1, interpolation='LINEAR')])]
    return dict(gltf=doc, binary=bytes(data), manifest=dict(idMap=ids, images=report['images']))

def load_fbx(folder, source, destination):
    import unreal as ue
    validate(destination)
    root = ue.Paths.convert_relative_path_to_full(ue.Paths.project_content_dir())
    check_empty(destination, root)
    assert not ue.EditorAssetLibrary.does_directory_exist(destination)
    bundle = decode(folder, source)
    meshes = {}
    actors = {}
    task = ue.AssetImportTask()
    task.filename = str(folder / 'Parts.fbx')
    task.destination_path = destination + '/Meshes'
    task.automated = True
    task.replace_existing = False
    task.save = False
    ue.AssetToolsHelpers.get_asset_tools().import_asset_tasks([task])
    for obj in task.get_objects():
        if isinstance(obj, ue.StaticMesh):
            idx = int(re.search('Part_(\\d+)', obj.get_name()).group(1))
            assert idx not in meshes
            meshes[idx] = obj
    ue.log('FBX_MESHES ' + str(len(meshes)))
    assert len(meshes) == len(bundle['gltf']['meshes'])
    subsystem = ue.get_editor_subsystem(ue.EditorActorSubsystem)
    keep = ue.AttachmentRule.KEEP_RELATIVE
    for n in bundle['gltf']['nodes'][1:]:
        key = n['id']
        actor = subsystem.spawn_actor_from_class(ue.StaticMeshActor, ue.Vector())
        actor.set_actor_label(key)
        actor.static_mesh_component.set_mobility(ue.ComponentMobility.MOVABLE)
        if 'mesh' in n:
            mesh = meshes[n['mesh']]
            ue.get_editor_subsystem(ue.StaticMeshEditorSubsystem).remove_collisions(mesh)
            assert ue.EditorAssetLibrary.save_loaded_asset(mesh, False)
            actor.static_mesh_component.set_static_mesh(mesh)
        if n['parent'] != 'World':
            actor.attach_to_actor(actors[n['parent']], 'None', keep, keep, keep, False)
        (x, y, z) = n['translation']
        (a, b, c, w) = n['rotation']
        actor.set_actor_relative_transform(ue.Transform([x, -y, z], ue.Quat(-a, b, -c, w).rotator(), n['scale']), False, True)
        actors[key] = actor
    return dict(bundle=bundle, actors=actors, meshes=meshes, destination=destination)
