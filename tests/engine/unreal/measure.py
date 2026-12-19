"""Measured fan editor checks. Run in a disposable level as described in README."""

import math
from pathlib import Path


def studio(materials):
    """Add a camera, three lights and material chart before calling assemble."""
    import unreal as ue

    spawn = ue.get_editor_subsystem(ue.EditorActorSubsystem).spawn_actor_from_class
    target = ue.Vector(0, 0, 13)

    def add(kind, xyz):
        pos = ue.Vector(*xyz)
        return spawn(kind, pos, ue.MathLibrary.find_look_at_rotation(pos, target))

    spawn(ue.PlayerStart, ue.Vector(1500, 1500, 0))
    for xyz, power in [((-40, 55, 80), 8), ((45, 25, 35), 3), ((5, -35, 44), 6)]:
        light = add(ue.DirectionalLight, xyz).light_component
        light.set_mobility(ue.ComponentMobility.MOVABLE)
        light.set_intensity(power)
        light.set_cast_shadows(False)
    camera = add(ue.CameraActor, (29, 72, 31))
    camera.camera_component.set_field_of_view(60)
    camera.set_editor_property("auto_activate_for_player", ue.AutoReceiveInput.PLAYER0)
    sphere = ue.load_asset("/Engine/BasicShapes/Sphere.Sphere")
    chart = list(materials["masters"].values())
    for i, material in enumerate(chart):
        position = ue.Vector((i - (len(chart) - 1) / 2) * 2.8, 0, -7.8)
        actor = spawn(ue.StaticMeshActor, position)
        actor.static_mesh_component.set_static_mesh(sphere)
        actor.static_mesh_component.set_material(0, material)
        actor.static_mesh_component.set_collision_enabled(ue.CollisionEnabled.NO_COLLISION)
        actor.set_actor_scale3d(ue.Vector(.024, .024, .024))
        actor.set_actor_label("Swatch_" + str(i))


def verify_pose(frame, rotor, guard, home):
    angle = math.radians(11 + frame * 192 / 30)
    expected = [8 * math.cos(angle), 0, 20.6 - 8 * math.sin(angle)]
    error = math.dist(rotor, expected)
    if not (error < .003 and math.dist(guard, home) < .001):
        raise ValueError(f"Check saved bindings, units and pivot at frame {frame}")
    return error


def capture(output):
    """Check a reopened fan map and export five front views and a perspective."""
    import unreal as ue

    world = ue.get_editor_subsystem(ue.UnrealEditorSubsystem).get_editor_world()
    level = world.get_path_name().split(".")[0]
    if not level.startswith("/Game/") or not level.endswith("/Assembly"):
        raise ValueError("Open the disposable Assembly map first")
    directory = Path(output)
    if not directory.is_absolute():
        raise ValueError("Choose a new absolute output directory")
    directory.mkdir()
    sequence = ue.load_asset(level.removesuffix("Assembly") + "Spin")
    editor = ue.LevelSequenceEditorBlueprintLibrary
    render = ue.RenderingLibrary
    subsystem = ue.get_editor_subsystem(ue.EditorActorSubsystem)
    actors = {a.get_actor_label(): a for a in subsystem.get_all_level_actors()}
    origin = ue.Vector(0, 70, 14)
    camera = subsystem.spawn_actor_from_class(ue.SceneCapture2D, origin)
    c = camera.capture_component2d
    c.capture_every_frame = c.capture_on_movement = False
    c.capture_source = ue.SceneCaptureSource.SCS_FINAL_COLOR_LDR
    c.fov_angle, c.ortho_width = 38, 52
    texture = render.create_render_target2d(world, 1024, 1024, ue.TextureRenderTargetFormat.RTF_RGBA8)
    c.texture_target = texture

    def xyz(v):
        return [v.x, v.y, v.z]

    errors = []
    try:
        if not editor.open_level_sequence(sequence):
            raise RuntimeError("Cannot open Spin")
        guard = actors["guard"]
        home = xyz(guard.get_actor_location())
        for frame in range(0, 61, 15):
            editor.set_current_time(frame)
            transform = actors["rotor"].get_actor_transform()
            witness = xyz(transform.transform_location(ue.Vector(8, 0, 0)))
            errors.append(verify_pose(frame, witness, xyz(guard.get_actor_location()), home))
            for label, pos in [("ortho", origin), ("perspective", ue.Vector(29, 72, 31))]:
                if frame and label == "perspective":
                    continue
                modes = ue.CameraProjectionMode
                c.projection_type = modes.ORTHOGRAPHIC if label == "ortho" else modes.PERSPECTIVE
                target = ue.MathLibrary.find_look_at_rotation(pos, ue.Vector(0, 0, 13))
                camera.set_actor_location_and_rotation(pos, target, False, True)
                filename = f"{label}-{frame}.png"
                c.capture_scene()
                render.export_render_target(world, texture, str(directory), filename)
                if not (directory / filename).is_file():
                    raise RuntimeError("Render export failed")
    finally:
        editor.close_level_sequence()
        c.texture_target = None
        render.release_render_target2d(texture)
        subsystem.destroy_actor(camera)
    return errors
