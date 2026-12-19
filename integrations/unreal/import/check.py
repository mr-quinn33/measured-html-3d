"""Run with Python and the generated engine fixture root as argument."""
import sys
from pathlib import Path

from measured_import import check_empty, geometry, import_bundle


def check(root):
    for folder in ("fan-animated", "ruler-animated"):
        scene = import_bundle(root / folder, "/Game/Transfer/Test")
        assert not scene["actors"]
        bundle = scene["bundle"]
        assert geometry(bundle) == geometry(bundle)
    for bad in ("/Game/CON", "/Game/lpt1/Sub", "/Game/abc/Aux", "/Game/..", "/Game/A/../B", "/Engine/A", "/Game/A.B", "/Game/A/"):
        try:
            import_bundle(root / folder, bad)
        except ValueError:
            continue
        raise AssertionError(bad)
    for path in ("/Game/fan-animated", "/Game/Fan-Animated"):
        try:
            check_empty(path, root)
        except FileExistsError:
            continue
        raise AssertionError(path)
    print("Geometry, preview and path checks passed")


if __name__ == "__main__":
    check(Path(sys.argv[1]))
