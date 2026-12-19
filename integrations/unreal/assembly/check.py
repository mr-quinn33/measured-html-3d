"""Run with the generated fan-animated directory as argument."""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "import"))
from measured_import import read_bundle
from measured_assembly import yaw_keys


if __name__ == "__main__":
    bundle = read_bundle(sys.argv[1])
    keys = yaw_keys(bundle)
    assert [k for k, _ in keys] == [0, 15, 30, 45, 60]
    assert [round(y) for _, y in keys] == [11, 107, 203, 299, 395]
    bundle["gltf"]["animations"][0]["samplers"][0]["interpolation"] = "STEP"
    try:
        yaw_keys(bundle)
    except ValueError:
        print("Verified continuous yaw and rejected unsupported interpolation")
    else:
        raise AssertionError("Accepted non-linear sampler")
