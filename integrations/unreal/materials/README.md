# Material transfer

Add both the sibling import directory and this directory to the editor Python
path. Use a trusted Measured 1.2 textured GLB in a fresh destination. Call
this step once between actor creation and map save.

~~~python
import measured_import, measured_materials
result = measured_import.import_bundle(folder, destination, dry_run=False)
look = measured_materials.apply_materials(result)
print(look["warnings"])
measured_import.save_map(result)
~~~

The Materials folder contains one M master per source material and an MI
instance per drawable part, assigned to component slot zero. Look up instances
by source ID with `look["instances"]["blade-0"]`. Set scalar Roughness,
Metallic and (for transparent surfaces) Alpha or vector Tint and Emission
in the instance editor and save the instance. Values multiply the corresponding
maps. In Python read back changes with MaterialEditingLibrary getters. In
Unreal 5.8 the scalar setter can return false even after a successful update.

* Base and Glow use sRGB. Base alpha stays linear. MASK uses the source clip
  threshold. BLEND uses conventional translucency and can sort differently.
* ORM is linear masks compression with R occlusion, G roughness and B metallic.
  Normal uses linear normal compression with green flipped for the engine.
  This assumes the exporter’s UV0, packed maps and unit normal and AO scales.
* Missing or damaged image references produce a warning and retain the
  constant factor. Without a normal map the master uses its surface normal.
  A rejected package hash stops the earlier import before material creation.
* Texture import uses temporary PNG files. For updates regenerate from the
  GLB in a new destination. Avoid direct texture reimport from those files.
  Leave partial failures isolated and return to the prior map.

Run `python integrations/unreal/materials/check.py FIXTURE_ROOT` to check
the plan offline. To check source fidelity export the imported textures as
PNG and compare decoded RGBA with the corresponding GLB image. Check the
sRGB and compression settings separately. This measures source data before
platform compression, lighting and tone mapping.
