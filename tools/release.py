"""Pack the shareable project and the independently installable skill. Run from a clean Git checkout."""
from hashlib import sha256
from pathlib import Path
import argparse
import hashlib
from io import BytesIO
import subprocess
import json
import re
from zipfile import ZipFile, ZipInfo, ZIP_DEFLATED

from privacy import inspect_file

ROOT = Path(__file__).resolve().parents[1]
SKILL = ROOT / "skills" / "build-html-3d"
DIST = ROOT / "dist"
VERSION = json.loads((ROOT / "package.json").read_text(encoding="utf-8"))["version"]
if not re.fullmatch(r"\d+\.\d+\.\d+", VERSION):
    raise ValueError("Expected a numeric release version")

# Explicit public inputs keep private designs, local paths, test profiles and dependencies out.
SCENES = ("starter", "fan", "headland", "orrery", "relay", "signal")
SKILL_FILES = (
    "references/handoff.md",
    "references/handoff-zh-CN.md",
    "scripts/handoff.mjs",
    "scripts/export/evaluate.mjs",
    "scripts/export/reader.mjs",
    "scripts/export/verify-scene.mjs",
    "references/turnaround-zh-CN.md",
    "references/turnaround.md",
    "scripts/export/turnaround/measure.mjs",
    "scripts/export/turnaround/plan.mjs",
    "scripts/export/turnaround/profile.mjs",
    "scripts/export/turnaround/request.mjs",
    "scripts/export/turnaround/review.mjs",
    "scripts/export/turnaround/run.mjs",
    "scripts/export/turnaround/studio.mjs",
    "scripts/export/turnaround/verify.mjs",
    "references/quickstart.md",
    "references/asset-workflow.md",
    "references/existing-projects.md",
    "references/input-routing.md",
    "references/reference-walkthrough.md",
    "references/changes.md",
    "references/continuity.md",
    "references/reopen.md",
    "references/revision.md",
    "references/diagnosis.md",
    "references/inspection.md",
    "references/repair.md",
    "references/recipes/art-direction.md",
    "references/recipes/form.md",
    "references/recipes/index.md",
    "references/recipes/interaction.md",
    "references/brief.md",
    "references/delivery.md",
    "references/first-run.md",
    "assets/viewer/materials/index.mjs",
    "exporters/atlas/index.mjs",
    "exporters/bake/index.mjs",
    "exporters/textures/index.mjs",
    "references/assets-zh-CN.md",
    "references/assets.md",
    "scripts/export/asset.mjs",
    "scripts/export/clips.mjs",
    "scripts/export/gltf/binary.mjs",
    "scripts/export/gltf/index.mjs",
    "scripts/export/gltf/materials.mjs",
    "scripts/export/material.mjs",
    "scripts/export/package.mjs",
    "scripts/export/tangents.mjs",
    "scripts/export/uv.mjs",
    "SKILL.md", "LICENSE", "agents/openai.yaml",
    "references/authoring.md", "references/reconstruction.md",
    "references/rendering.md", "references/testing.md",
    "references/exports.md", "references/exports-zh-CN.md",
    "assets/examples/fan-dimensions.json", "scripts/doctor.mjs",
    "scripts/export/capture.mjs", "scripts/export/files.mjs", "scripts/export/lines.mjs",
    "scripts/export/masks.mjs", "scripts/export/png.mjs", "scripts/export/pose.mjs",
    "scripts/export/raster.mjs", "scripts/export/run.mjs", "scripts/export/sheet.mjs",
    "scripts/export/surface.mjs", "scripts/export/views.mjs",
    "scripts/html3d.mjs", "scripts/source.mjs", "scripts/fit.mjs",
    "scripts/glb.mjs", "scripts/preview.mjs", "assets/examples/landmarks.json",
    "assets/viewer/math.js", "assets/viewer/geometry.js", "assets/viewer/scene.js",
    "assets/viewer/visibility.js", "assets/viewer/controls.js", "assets/viewer/renderer.js",
    "assets/viewer/shell.html", "assets/viewer/style.css",
    *(f"assets/examples/{name}.js" for name in SCENES),
)
PROJECT_FILES = (
    "docs/decisions/scene-handoff.md",
    "tests/handoff/evaluate.test.mjs",
    "tests/handoff/receipts.test.mjs",
    "tests/handoff/verify.test.mjs",
    "tests/handoff/files.test.mjs",
    "tests/interchange/handoff/paddle.js",
    "tests/interchange/handoff/fixture.mjs",
    "tests/interchange/handoff/render.mjs",
    "tests/interchange/handoff/review.mjs",
    "tests/interchange/handoff/run.mjs",
    "tests/interchange/handoff/example.test.mjs",
    "tests/interchange/handoff/browser.mjs",
    "docs/decisions/turnaround/README.md",
    "docs/turnaround.jpg",
    "tests/skill/turnaround/README.md",
    "tests/skill/turnaround/acceptance.mjs",
    "tests/skill/turnaround/cli.test.mjs",
    "tests/skill/turnaround/fixtures/chest.mjs",
    "tests/skill/turnaround/fixtures/generate.mjs",
    "tests/skill/turnaround/fixtures/index.mjs",
    "tests/skill/turnaround/frame.test.mjs",
    "tests/skill/turnaround/inspect.mjs",
    "tests/skill/turnaround/measure.test.mjs",
    "tests/skill/turnaround/profile.test.mjs",
    "tests/skill/turnaround/request.test.mjs",
    "tests/skill/turnaround/review.mjs",
    "tests/skill/turnaround/studio.mjs",
    "tests/skill/turnaround/verify.test.mjs",
    "docs/start/maintenance.md",
    "tests/skill/effort/README.md",
    "tests/skill/effort/check.mjs",
    "tests/skill/held-out/README.md",
    "tests/skill/install-matrix/README.md",
    "tests/skill/install-matrix/check.mjs",
    "tests/skill/asset-workflow/README.md",
    "tests/skill/asset-workflow/check.mjs",
    "tests/skill/existing-page/README.md",
    "tests/skill/existing-page/check.mjs",
    "tests/skill/inputs/check.mjs",
    "tests/skill/reference/README.md",
    "tests/skill/reference/check.mjs",
    "tests/skill/continuity/README.md",
    "tests/skill/preservation/README.md",
    "tests/skill/preservation/check.mjs",
    "tests/skill/recovery/check.mjs",
    "tests/skill/revision/README.md",
    "tests/skill/revision/check.mjs",
    "tests/skill/defects/README.md",
    "tests/skill/defects/check.mjs",
    "tests/skill/probes/README.md",
    "tests/skill/probes/check.mjs",
    "tests/skill/repairs/README.md",
    "tests/skill/repairs/check.mjs",
    "tests/skill/reports/README.md",
    "tests/skill/reports/generate.mjs",
    "tests/skill/creative-review/README.md",
    "tests/skill/routing/README.md",
    "tests/skill/delivery/roundtrip.mjs",
    "tests/skill/evaluation/README.md",
    "tests/skill/first-run/rehearse.mjs",
    "tests/skill/trials/README.md",
    "contracts/adapters-v1/README.md",
    "exporters/fbx/profiles/README.md",
    "exporters/fbx/profiles/export.py",
    "exporters/fbx/provider/README.md",
    "exporters/fbx/provider/driver.py",
    "exporters/fbx/provider/index.mjs",
    "integrations/unreal/assembly/README.md",
    "integrations/unreal/assembly/check.py",
    "integrations/unreal/assembly/measured_assembly.py",
    "integrations/unreal/import/README.md",
    "integrations/unreal/import/check.py",
    "integrations/unreal/import/measured_import.py",
    "integrations/unreal/materials/README.md",
    "integrations/unreal/materials/check.py",
    "integrations/unreal/materials/measured_materials.py",
    "integrations/unreal/reimport/README.md",
    "integrations/unreal/reimport/check.py",
    "integrations/unreal/reimport/measured_reimport.py",
    "tests/engine/fbx/README.md",
    "tests/engine/fbx/check.mjs",
    "tests/engine/fixtures/calibration.md",
    "tests/engine/fixtures/generate.mjs",
    "tests/engine/fixtures/ruler.js",
    "tests/engine/unreal/FBX-usage.md",
    "tests/engine/unreal/README.md",
    "tests/engine/unreal/check.py",
    "tests/engine/unreal/flatten.py",
    "tests/engine/unreal/measure.py",
    "tests/engine/unreal/measured_fbx.py",
    "tests/work/13-FBX/provider.test.mjs",
    "tests/work/13-FBXDATA/reader.py",
    "docs/adapters/README.md",
    "docs/adapters/README.zh-CN.md",
    "contracts/asset-v1/README.md",
    "contracts/asset-v1/asset.test.mjs",
    "contracts/material-v1/README.md",
    "contracts/material-v1/material.test.mjs",
    "tests/interchange/matrix/check.mjs",
    "tests/interchange/matrix/inspect.mjs",
    "tests/interchange/matrix/motion.mjs",
    "tests/interchange/reader/index.mjs",
    "tests/interchange/reader/legacy.json",
    "tests/interchange/reader/reader.test.mjs",
    "tests/materials/check.mjs",
    "tests/uv/README.md",
    "tests/uv/uv.test.mjs",
    "tests/work/12-ATLAS/atlas.test.mjs",
    "tests/work/12-BAKE/bake.test.mjs",
    "tests/work/12-CLIP/clip.test.mjs",
    "tests/work/12-GATE/asset-cli.test.mjs",
    "tests/work/12-PACK/pack.test.mjs",
    "tests/work/12-TANGENT/check.mjs",
    "tests/work/12-TEX/textures.test.mjs",
    "tests/work/12-WRITE/check.mjs",
    ".editorconfig",
    ".gitattributes",
    ".github/ISSUE_TEMPLATE/bug.md",
    ".github/ISSUE_TEMPLATE/config.yml",
    ".github/ISSUE_TEMPLATE/docs.md",
    ".github/ISSUE_TEMPLATE/feature.md",
    ".github/ISSUE_TEMPLATE/import.md",
    ".github/ISSUE_TEMPLATE/performance.md",
    ".github/ISSUE_TEMPLATE/render.md",
    ".github/PULL_REQUEST_TEMPLATE.md",
    ".gitignore",
    "CHANGELOG.md",
    "CODE_OF_CONDUCT.md",
    "CONTRIBUTING.md",
    "GOVERNANCE.md",
    "LICENSE",
    "README.md",
    "README.zh-CN.md",
    "SECURITY.md",
    "SUPPORT.md",
    "THIRD_PARTY_NOTICES.md",
    "contracts/export-v1/README.md",
    "contracts/export-v1/example.test.mjs",
    "contracts/export-v1/invalid.json",
    "contracts/export-v1/valid.json",
    "docs/architecture/README.md",
    "docs/architecture/README.zh-CN.md",
    "docs/compatibility/README.md",
    "docs/decisions/README.md",
    "docs/development/README.md",
    "docs/fan.jpg",
    "docs/faq/README.md",
    "docs/faq/README.zh-CN.md",
    "docs/headland.jpg",
    "docs/orrery.jpg",
    "docs/provenance/README.md",
    "docs/provenance/audit.mjs",
    "docs/relay.jpg",
    "docs/release/README.md",
    "docs/security/README.md",
    "docs/signal.jpg",
    "docs/start/README.md",
    "docs/start/README.zh-CN.md",
    "docs/supply-chain/README.md",
    "docs/triage/README.md",
    "examples/fan.html",
    "examples/headland.html",
    "examples/orrery.html",
    "examples/relay.html",
    "examples/signal.html",
    "examples/starter.html",
    "package.json",
    "tests/baseline/README.md",
    "tests/baseline/check.mjs",
    "tests/baseline/expected.json",
    "tests/browser.mjs",
    "tests/export/views/check.mjs",
    "tests/export/views/generate.mjs",
    "tests/export/views/network.mjs",
    "tests/export/views/png.mjs",
    "tests/fixtures/measure/expected.mjs",
    "tests/fixtures/measure/hinge.js",
    "tests/fixtures/measure/measure.test.mjs",
    "tests/fixtures/measure/occluded.js",
    "tests/fixtures/measure/rod.js",
    "tests/fixtures/measure/ruler.js",
    "tests/fixtures/measure/scaled.js",
    "tests/fixtures/measure/wedge.js",
    "tests/work/11-CAPTURE/capture.test.mjs",
    "tests/work/11-CLI/cli.test.mjs",
    "tests/work/11-DEPTH/check.mjs",
    "tests/work/11-DOCTOR/check.mjs",
    "tests/work/11-FILES/files.test.mjs",
    "tests/work/11-LINES/check.mjs",
    "tests/work/11-MASK/masks.test.mjs",
    "tests/work/11-POSE/pose.test.mjs",
    "tests/work/11-SHEET/sheet.test.mjs",
    "tests/work/11-UX/check.mjs",
    "tests/work/11-VIEW/check.mjs",
    "tests/work/shared/check.mjs",
    "tests/math.test.mjs",
    "tests/pipeline.test.mjs",
    "tests/visual/README.md",
    "tests/visual/regressions.mjs",
    "tools/check-dependencies.mjs",
    "tools/check-generated.mjs",
    "tools/check-local.mjs",
    "tools/check-style.mjs",
    "tools/check-visual.mjs",
    "tools/examples.mjs",
    "tools/privacy.py",
    "tools/release.py",
    "tools/test_privacy.py",
)


def git(*args):
    return subprocess.check_output(["git", *args], cwd=ROOT)


def source_revision():
    revision = git("rev-parse", "--verify", "HEAD").decode().strip()
    if not re.fullmatch("[0-9a-f]{40}|[0-9a-f]{64}", revision):
        raise ValueError("Invalid revision")
    if git("status", "--porcelain", "--untracked-files=all"):
        raise ValueError("Use a clean checkout")
    return revision


def files_for(base, names):
    result = {}
    for name in names:
        file = base / name
        if file.resolve() != file or not file.is_file() or file.stat().st_nlink != 1:
            raise ValueError(f"Expected a regular release input at {name}")
        data = file.read_bytes()
        inspect_file(name, data)
        result[name] = data
    return result


def verify_sources(project, revision):
    # Compare raw bytes as well as Git status (filters and skip-worktree can hide drift).
    tree = git("ls-tree", "-rz", revision).split(b"\0")[:-1]
    if len(tree) != len(project):
        raise ValueError("Review release allowlist")
    for entry in tree:
        meta, name = entry.split(b"\t", 1)
        mode, kind, oid = meta.split()
        if mode not in (b"100644", b"100755") or kind != b"blob":
            raise ValueError("Unexpected source type")
        data = project[name.decode()]
        digest = hashlib.new("sha1" if len(oid) == 40 else "sha256")
        digest.update(f"blob {len(data)}\0".encode() + data)
        if digest.hexdigest().encode() != oid:
            raise ValueError("Release input differs from commit")


def archive(stem, contents, revision, inventory):
    record = {
        "format": 1, "package": stem, "version": VERSION,
        "sourceRevision": revision, "license": "MIT",
        "sbom": inventory,
        "files": {k: sha256(v).hexdigest() for k, v in contents.items()},
    }
    manifest = (json.dumps(record, sort_keys=True, indent=2) + "\n").encode()
    inspect_file("MANIFEST.json", manifest)
    entries = {**contents, "MANIFEST.json": manifest}
    buffer = BytesIO()
    with ZipFile(buffer, "w") as out:
        for name, data in sorted(entries.items()):
            item = ZipInfo(f"{stem}/{name}", (1980, 1, 1, 0, 0, 0))
            item.create_system = 3
            item.external_attr = 0o100644 << 16
            out.writestr(item, data, compress_type=ZIP_DEFLATED, compresslevel=9)
    with ZipFile(buffer) as check:
        if check.namelist() != [f"{stem}/{k}" for k in sorted(entries)]:
            raise ValueError("Archive member mismatch")
        for name, data in entries.items():
            if check.read(f"{stem}/{name}") != data:
                raise ValueError("Archive readback failed")
    return buffer.getvalue()


def compare(path, expected):
    if (path.resolve() != path or not path.is_file() or path.stat().st_nlink != 1
            or path.stat().st_size != len(expected) or path.read_bytes() != expected):
        raise ValueError(f"Unexpected release bytes for {path.name}")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--verify", action="store_true", help="rebuild in memory and compare dist")
    args = parser.parse_args()
    if DIST.resolve() != DIST:
        raise ValueError("Refusing a redirected output directory")
    if not args.verify and DIST.exists() and any(DIST.iterdir()):
        raise FileExistsError("Use a fresh dist directory")
    revision = source_revision()
    skill = files_for(SKILL, SKILL_FILES)
    project = files_for(ROOT, PROJECT_FILES)
    if project["LICENSE"] != skill["LICENSE"]:
        raise ValueError("License copies differ")
    project.update({"skills/build-html-3d/" + k: v for k, v in skill.items()})
    verify_sources(project, revision)
    subprocess.run(["node", "docs/provenance/audit.mjs", "--stdin"], cwd=ROOT,
                   input="\n".join(project).encode(), check=True)
    inventory = json.loads(subprocess.check_output(["node", "tools/check-dependencies.mjs"], cwd=ROOT))
    outputs = {}
    packages = {"build-html-3d": skill, "measured-html-3d": project}
    for label, prefix in (("fbx", "exporters/fbx/"), ("unreal", "integrations/unreal/")):
        adapter = {k: v for k, v in project.items() if k.startswith(prefix) or
                   (label == "unreal" and k.startswith("tests/engine/unreal/"))}
        if not adapter or any(Path(k).suffix not in (".py", ".mjs", ".md", ".json") for k in adapter):
            raise ValueError("Review optional adapter payload")
        adapter.update({k: v for k, v in project.items()
                        if k == "LICENSE" or k.startswith(("docs/adapters/", "contracts/adapters-v1/"))})
        packages["measured-" + label] = adapter
    for stem, payload in packages.items():
        outputs[f"{stem}-{VERSION}.zip"] = archive(stem, payload, revision, inventory)
    sums = "".join(f"{sha256(v).hexdigest()}  {k}\n" for k, v in outputs.items())
    outputs["SHA256SUMS"] = sums.encode("ascii")
    if not args.verify:
        DIST.mkdir(exist_ok=True)
        for name, data in outputs.items():
            with (DIST / name).open("xb") as out:
                out.write(data)
    if {p.name for p in DIST.iterdir()} != set(outputs):
        raise ValueError("Unexpected release inventory")
    for name, data in outputs.items():
        compare(DIST / name, data)
    print(revision)
    print(sums, end="")


if __name__ == "__main__":
    main()
