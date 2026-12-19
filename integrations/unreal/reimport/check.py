"""Generate a relocated fixture with one translated blade for editor tests."""
import hashlib
import json
from pathlib import Path
import struct
import sys

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "import"))
from measured_reimport import read_bundle, signatures, compare


def check(source, out):
    before = read_bundle(source)
    original = signatures(before)
    doc = before["gltf"]
    data = bytearray(before["binary"])
    node = doc["nodes"][before["manifest"]["idMap"]["blade-0"]]
    prim, = doc["meshes"][node["mesh"]]["primitives"]
    acc = doc["accessors"][prim["attributes"]["POSITION"]]
    start = doc["bufferViews"][acc["bufferView"]]["byteOffset"]
    for p in range(start, start+12*acc["count"], 12):
        struct.pack_into("<f", data, p, struct.unpack_from("<f", data, p)[0]+.1)
    for bound in ("min", "max"):
        acc[bound][0] += .1
    text = json.dumps(doc).encode()
    text += b" " * (-len(text) % 4)
    raw = (struct.pack("<4sIII4s", b"glTF", 2, 28+len(text)+len(data), len(text), b"JSON")
           + text + struct.pack("<I4s", len(data), b"BIN\0") + data)
    meta = before["manifest"]
    record, = [item for item in meta["files"] if item["path"] == "scene.glb"]
    record.update(bytes=len(raw), sha256=hashlib.sha256(raw).hexdigest())
    out.mkdir()
    (out / "scene.glb").write_bytes(raw)
    (out / "manifest.json").write_text(json.dumps(meta), encoding="utf-8")
    changed = signatures(read_bundle(out))
    assert compare(original, changed)["changed"] == ["blade-0"]
    assert compare(changed, changed)["changed"] == []
    rows = changed["rows"]
    rows["new"] = rows.pop("blade-2")
    rows["blade-3"]["frame"] = None
    report = compare(original, changed)
    assert report["added"] == ["new"] and report["removed"] == ["blade-2"]
    assert report["conflicts"] == ["blade-3"]
    print("Isolated blade change, unchanged, additions, removals and frame conflicts passed")


if __name__ == "__main__":
    check(Path(sys.argv[1]), Path(sys.argv[2]))
