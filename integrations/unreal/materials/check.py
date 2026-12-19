"""Run against a generated reference bundle outside the editor."""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "import"))
from measured_import import read_bundle
from measured_materials import plan


def check(root):
    for family, slots, count, textures in [("fan", 9, 183, 21), ("ruler", 3, 26, 4)]:
        bundle = read_bundle(root / (family + "-animated"))
        specs, images, parts, warnings = plan(bundle)
        assert not warnings and len(parts) == count
        assert len(specs) == slots and len(images) == textures
        if family == "fan":
            blade = specs[parts["blade-0"]]
            assert blade["maps"]["Base"][2:] == (33071, 33071)
            assert any(spec["maps"]["Glow"] for spec in specs.values())
        else:
            assert specs[parts["mirrorA"]]["double"]
        doc = bundle["gltf"]
        mat = doc["materials"][0]
        ref = mat["normalTexture"]
        texture = doc["textures"][ref["index"]]
        image = doc["images"][texture["source"]]
        view = doc["bufferViews"][image["bufferView"]]
        for obj, key in ((ref, "index"), (texture, "source"), (texture, "sampler"),
                         (image, "bufferView"), (view, "byteOffset"), (view, "byteLength")):
            original = obj[key]
            for invalid in (-1, False, 1.5, len(bundle["binary"])+1):
                obj[key] = invalid
                broken, _, _, messages = plan(bundle)
                assert broken[0]["maps"]["Normal"] is None and any("Normal" in m for m in messages)
            obj[key] = original
        assert plan(bundle)[0] == specs
        mat.update(alphaMode="MASK", alphaCutoff=.65)
        mat["normalTexture"]["index"] = 1000
        specs, _, _, warnings = plan(bundle)
        assert specs[0]["cutoff"] == .65 and specs[0]["maps"]["Normal"] is None
        assert len(warnings) == 1 and "Normal" in warnings[0]
        mat["alphaMode"] = "INVALID"
        try:
            plan(bundle)
        except ValueError:
            continue
        raise AssertionError("Unsupported alpha accepted")
    print("Material bindings, cutoff, fallback and rejection passed")


if __name__ == "__main__":
    check(Path(sys.argv[1]))
