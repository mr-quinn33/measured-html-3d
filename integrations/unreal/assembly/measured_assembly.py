"""Optional rigid assembly for the measured fan's local Z clip."""

import math
import struct


def yaw_keys(bundle):
    doc = bundle["gltf"]
    animation, = doc["animations"]
    channel, = animation["channels"]
    sampler = animation["samplers"][channel["sampler"]]
    if (channel["target"]["path"] != "rotation" or sampler["interpolation"] != "LINEAR"
            or channel["target"]["node"] != bundle["manifest"]["idMap"]["rotor"]):
        raise ValueError("Expected a single LINEAR rotor rotation")

    def values(index, fmt):
        acc = doc["accessors"][index]
        view = doc["bufferViews"][acc["bufferView"]]
        if acc["componentType"] != 5126 or view.get("byteStride", struct.calcsize(fmt)) != struct.calcsize(fmt):
            raise ValueError("Expected packed float key data")
        offset = view.get("byteOffset", 0) + acc.get("byteOffset", 0)
        for i in range(acc["count"]):
            yield struct.unpack_from(fmt, bundle["binary"], offset + i * struct.calcsize(fmt))

    keys = []
    for (time,), (x, y, z, w) in zip(values(sampler["input"], "<f"), values(sampler["output"], "<4f"), strict=True):
        frame = round(time * 30)
        if abs(frame - time * 30) > .001 or abs(x) + abs(y) > .00001 or (keys and frame <= keys[-1][0]):
            raise ValueError("Expected ordered 30 fps Z rotations")
        angle = math.degrees(2 * math.atan2(-z, w))
        if keys:
            angle = keys[-1][1] + math.remainder(angle - keys[-1][1], 360)
        keys.append((frame, angle))
    if len(keys) < 2 or keys[0][0] != 0:
        raise ValueError("Expected motion from frame zero")
    return keys


def assemble(scene, sockets=None):
    """sockets maps names to (parent source ID, UE centimetre offset)."""
    import unreal as ue
    from measured_import import check_empty, validate, save_map

    actors = scene["actors"]
    keys = yaw_keys(scene["bundle"])
    sockets = sockets if sockets is not None else {"Axle": ("rotor", (0, 0, 0))}
    for name, (parent, offset) in sockets.items():
        if not name.isidentifier() or parent not in actors or len(offset) != 3 or not all(map(math.isfinite, offset)):
            raise ValueError("Invalid socket hint")
    destination = scene["destination"]
    validate(destination)
    path = destination + "/Spin"
    check_empty(path, ue.Paths.convert_relative_path_to_full(ue.Paths.project_content_dir()))
    if ue.EditorAssetLibrary.does_asset_exist(path):
        raise FileExistsError(path)
    # Bind possessables only after the world has its final package path.
    level = save_map(scene)
    world = ue.get_editor_subsystem(ue.UnrealEditorSubsystem).get_editor_world()
    if world.get_path_name().split(".")[0] != level:
        raise RuntimeError("Expected the new assembly level")
    sequence = ue.AssetToolsHelpers.get_asset_tools().create_asset(
        "Spin", destination, ue.LevelSequence, ue.LevelSequenceFactoryNew())
    sequence.set_display_rate(ue.FrameRate(30, 1))
    sequence.set_playback_start(0)
    sequence.set_playback_end(keys[-1][0] + 1)
    track = sequence.add_possessable(actors["rotor"]).add_track(ue.MovieScene3DTransformTrack)
    section = track.add_section()
    section.set_range(0, keys[-1][0] + 1)
    channels = section.get_channels_by_type(ue.MovieSceneScriptingDoubleChannel)
    for frame, angle in keys:
        channels[5].add_key(ue.FrameNumber(frame), angle,
                            interpolation=ue.MovieSceneKeyInterpolation.LINEAR)
    if not ue.EditorAssetLibrary.save_loaded_asset(sequence, False):
        raise RuntimeError("Cannot save sequence")

    subsystem = ue.get_editor_subsystem(ue.EditorActorSubsystem)
    player = subsystem.spawn_actor_from_class(ue.LevelSequenceActor, ue.Vector())
    player.set_sequence(sequence)
    settings = player.get_editor_property("playback_settings")
    settings.set_editor_property("auto_play", True)
    player.set_editor_property("playback_settings", settings)
    mobile = set()
    for key, actor in actors.items():
        parent = actor.get_attach_parent_actor()
        if key == "rotor" or (parent and parent.get_actor_label() in mobile):
            mobile.add(key)
        component = actor.static_mesh_component
        component.set_collision_enabled(ue.CollisionEnabled.NO_COLLISION)
        node = scene["bundle"]["gltf"]["nodes"][scene["bundle"]["manifest"]["idMap"][key]]
        component.set_cast_shadow(node["extras"].get("cast", True))
        if key not in mobile:
            component.set_mobility(ue.ComponentMobility.STATIC)

    markers = {}
    keep = ue.AttachmentRule.KEEP_RELATIVE
    for key, (parent, offset) in sockets.items():
        marker = subsystem.spawn_actor_from_class(ue.StaticMeshActor, ue.Vector())
        marker.set_actor_label("Socket_" + key)
        marker.static_mesh_component.set_mobility(ue.ComponentMobility.MOVABLE)
        marker.attach_to_actor(actors[parent], "None", keep, keep, keep, False)
        marker.set_actor_relative_location(ue.Vector(*offset), False, True)
        markers[key] = marker
    if not ue.get_editor_subsystem(ue.LevelEditorSubsystem).save_current_level():
        raise RuntimeError("Cannot persist sequence player and attachment markers")
    return dict(sequence=sequence, player=player, sockets=markers, mobile=sorted(mobile),
                report=["Sockets are attachment markers", "No authored proxy: collision off",
                        "No authored LOD chain: base only", "No lightmap hints: use dynamic lighting",
                        "Only rotor Z motion supported", "Mobility inferred from rotor subtree"])
