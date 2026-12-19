# Local Blender provider

Use Node 20+ and your own Blender 5.2.6 installation with glTF import and FBX
export enabled. If unavailable, keep the portable package. Run the probe with
absolute paths to the executable and an existing private writable cache folder.

```text
node index.mjs BLENDER CACHE
node index.mjs BLENDER CACHE INPUT OUTPUT PROFILE
```

Use trusted local GLB or glTF packages only, including all referenced files.
The executable, installed scripts, input, cache, output parent and their
ancestors must be trusted, link-free, local and free from concurrent edits.
No sandbox for hostile files is provided. OUTPUT must be a new folder. The
second command needs the adjacent profiles package. Choose static, rigid or
combined. Check report.json and sidecars with scene.fbx. Keep logs private.

The module exports probe({ blender, cache }) and convert({ blender, cache,
input, output, profile }). Both accept timeoutMs (default 120000, maximum
3600000) and an AbortSignal named signal. They return info and the last
8192 log characters. Ctrl+C cancels a CLI run. Failure discards the private
stage after process exit. After a host crash inspect leftover .fbx- folders
and remove only your own abandoned stages. Successful publication is a
directory rename. Never consume a stage as a completed transfer. Validate
dimensions and motion separately in the intended application.
