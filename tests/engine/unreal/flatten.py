"""Calibration pair only. See FBX-usage.md."""
if not __debug__:
    raise RuntimeError("Assertions required")
import sys
sys.dont_write_bytecode = True
import bpy, hashlib, json, math
from pathlib import Path
from mathutils import Matrix
(src, dst) = map(Path, sys.argv[-2:])
for family in ['ruler', 'fan']:
    source = src / (family + '-animated')
    folder = dst / family
    folder.mkdir()
    report = json.loads((source / 'report.json').read_text())['result']
    f = source / 'scene.fbx'
    assert hashlib.sha256(f.read_bytes()).hexdigest() == report['fbxSha256']
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.render.fps = 30
    assert bpy.ops.wm.fbx_import(filepath=str(f)) == {'FINISHED'}
    C = Matrix.Rotation(-math.pi / 2, 4, 'X')
    nodes = []
    keys = []

    def local(obj):
        return C @ obj.matrix_local @ C.inverted()
    if family == 'fan':
        for frame in range(61):
            scene.frame_set(1 + frame)
            q = local(scene.objects['rotor']).to_quaternion()
            keys.append([q.x, q.y, q.z, q.w])
    scene.frame_set(1)
    count = 0
    pairs = []
    for item in report['parts']:
        if item['name'] == 'World':
            continue
        obj = scene.objects[item['name']]
        assert obj.parent.name == item['parent']
        (pos, q, scale) = local(obj).decompose()
        entry = dict(id=item['id'], parent=item['parent'], translation=list(pos), rotation=[q.x, q.y, q.z, q.w], scale=list(scale))
        nodes.append(entry)
        if obj.type == 'MESH':
            assert [s.name for s in obj.material_slots] == item['slots']
            (slot,) = item['slots']
            entry['material'] = [m['name'] for m in report['materials']].index(slot)
            entry['mesh'] = count
            pairs.append((obj, entry))
            count += 1
    for (obj, entry) in pairs:
        obj.animation_data_clear()
        obj.parent = None
        obj.matrix_world = Matrix.Identity(4)
        obj.data.transform(C)
        obj.data.materials.clear()
        obj.name = obj.data.name = f"Part_{entry['mesh']:04}"
        entry['bounds'] = [[fn((v.co[i] for v in obj.data.vertices)) for i in range(3)] for fn in (min, max)]
    scene.unit_settings.system = 'METRIC'
    scene.unit_settings.scale_length = 0.01
    bpy.context.view_layer.update()
    assert bpy.ops.export_scene.fbx(filepath=str(folder / 'Parts.fbx'), object_types={'MESH'}, axis_forward='-Y', axis_up='Z', global_scale=1, apply_unit_scale=True, apply_scale_options='FBX_SCALE_UNITS', use_tspace=True, mesh_smooth_type='FACE', bake_anim=False, path_mode='RELATIVE') == {'FINISHED'}
    (folder / 'layout.json').write_text(json.dumps(dict(nodes=nodes, keys=keys, source=report['fbxSha256'], geometry=hashlib.sha256((folder / 'Parts.fbx').read_bytes()).hexdigest()), indent=2))
    print('READY', family, count)
