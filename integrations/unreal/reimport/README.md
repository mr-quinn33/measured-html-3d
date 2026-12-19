# Selective geometry reimport

Use trusted Measured GLB packages only. Keep the initial map, meshes and a
backup of each accepted revision. Run in an isolated editor session. Add
the sibling import directory and this directory to the Python path.

After completing the assembly and saving its map, record the source IDs and
generated asset paths. Keep the returned JSON-serializable dictionary with
the corresponding saved revision. After reopening the map, rebuild the actors
dictionary by matching the first path of each state["assets"] pair against
actor.get_path_name() from EditorActorSubsystem.get_all_level_actors().
Never identify an actor by its display name.

~~~python
import measured_reimport as changes
actors = result["actors"]
state = changes.track(result)
print(changes.preview(state, actors, new_folder))
~~~

A relocated folder needs its original scene.glb and manifest.json. Preview
reports source additions, removals, geometry changes, source frame or slot
conflicts, shared context changes and local actor or mesh replacements.
Review local sculpting separately because path comparison cannot detect
in-place mesh edits. Blocked structure, animation, texture or material changes
require a fresh assembly alongside the old map and manual reconciliation.

~~~python
candidate = changes.update(state, actors, new_folder, ["blade-0"],
                           "/Game/Transfer/RevisionB")
print(changes.preview(candidate, actors, new_folder))
~~~

Choose a fresh content folder each time geometry changes. No changes means
no import or asset creation. Changed IDs get new meshes while retaining their
current slot-zero component material, actor attachment and transform.
Unselected changes remain pending. Use on movable rigid parts. Recheck
collision, generated LODs and lighting before accepting any replacement.

Pass an optional read-only verify(candidate) callback that raises on failure.
An exception during assignment or verification restores the previous component
meshes and materials. Failed staging can leave isolated assets in the new
folder. Inspect references before removing them. After a crash discard the
unsaved map and reopen the last saved revision with its matching state.
Only save the updated level and record the candidate state after review.

Offline fixture test from the project root (new directory required):

~~~sh
python integrations/unreal/reimport/check.py FIXTURE_ROOT/fan-animated NEW_DIR
~~~

The synthetic package shifts blade-0 by 0.1 cm along its local X axis.
Only the GLB and its manifest are written for this importer test.
