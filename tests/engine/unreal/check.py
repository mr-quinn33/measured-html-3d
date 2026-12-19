"""Outside Unreal, verify the checks can reject a stationary rotor and drifting guard."""
from measure import verify_pose


if __name__ == "__main__":
    origin = [0, 0, 20.6]
    start = [7.85301747, 0, 19.07352805]
    middle = [-7.36403876, 0, 23.72584919]
    assert verify_pose(0, start, origin, origin) < .00001
    assert verify_pose(30, middle, origin, origin) < .00001
    for witness, guard in ((start, origin), (middle, [0, .1, 20.6])):
        try:
            verify_pose(30, witness, guard, origin)
        except ValueError:
            continue
        raise AssertionError("Accepted a broken transform")
    print("Pose checks passed")
