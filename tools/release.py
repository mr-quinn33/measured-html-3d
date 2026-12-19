"""Pack the shareable project and the independently installable skill. Standard library only."""
from hashlib import sha256
from pathlib import Path
import json
import re
from zipfile import ZipFile, ZipInfo, ZIP_DEFLATED

ROOT = Path(__file__).resolve().parents[1]
SKILL = ROOT / "skills" / "build-html-3d"
DIST = ROOT / "dist"
VERSION = json.loads((ROOT / "package.json").read_text(encoding="utf-8"))["version"]
if not re.fullmatch(r"\d+\.\d+\.\d+", VERSION):
    raise ValueError("Expected a numeric release version")

# Explicit public inputs keep private designs, local paths, test profiles and dependencies out.
SCENES = ("starter", "fan", "headland", "orrery", "relay", "signal")
SKILL_FILES = (
    "SKILL.md", "LICENSE", "agents/openai.yaml",
    "references/authoring.md", "references/reconstruction.md",
    "references/rendering.md", "references/testing.md",
    "scripts/html3d.mjs", "scripts/source.mjs", "scripts/fit.mjs",
    "scripts/glb.mjs", "scripts/preview.mjs", "assets/examples/landmarks.json",
    "assets/viewer/math.js", "assets/viewer/geometry.js", "assets/viewer/scene.js",
    "assets/viewer/visibility.js", "assets/viewer/controls.js", "assets/viewer/renderer.js",
    "assets/viewer/shell.html", "assets/viewer/style.css",
    *(f"assets/examples/{name}.js" for name in SCENES),
)
PROJECT_FILES = (
    ".gitattributes", ".gitignore", "LICENSE", "README.md", "README.zh-CN.md", "package.json",
    "tests/math.test.mjs", "tests/pipeline.test.mjs", "tests/browser.mjs",
    "tools/examples.mjs", "tools/release.py",
    *(f"examples/{name}.html" for name in SCENES),
    *(f"docs/{name}.jpg" for name in SCENES if name != "starter"),
)
PROHIBITED = re.compile(rb"(?:[a-z]:[\\/](?:Users|Documents and Settings|home|workspace)[\\/]|"
                        rb"/(?:Users|home)/[^ /\n]+/|file:///[a-z]:/|"
                        rb"-----BEGIN [A-Z ]*PRIVATE KEY-----)", re.I)


def files_for(base, names):
    result = {}
    for name in names:
        file = base / name
        if file.resolve() != file or not file.is_file():
            raise ValueError(f"Expected a regular release input at {name}")
        data = file.read_bytes()
        if file.suffix != ".jpg" and PROHIBITED.search(data):
            raise ValueError(f"Review potentially private content in {name}")
        result[name] = data
    return result


def archive(stem, contents):
    path = DIST / f"{stem}-{VERSION}.zip"
    # Refuse to follow a symlink or silently replace a prior release.
    if path.exists() or path.is_symlink():
        raise FileExistsError(path)
    entries = {f"{stem}/{name}": data for name, data in sorted(contents.items())}
    with ZipFile(path, "x", compression=ZIP_DEFLATED) as out:
        for name, data in entries.items():
            item = ZipInfo(name, (1980, 1, 1, 0, 0, 0))
            item.create_system = 3
            item.external_attr = (0o100644 << 16)
            out.writestr(item, data, compress_type=ZIP_DEFLATED, compresslevel=9)
    with ZipFile(path) as check:
        if check.namelist() != list(entries) or any(check.read(k) != v for k, v in entries.items()):
            raise ValueError(f"Archive readback failed for {path.name}")
    print(f"{path.name}  {len(entries)} files")
    return f"{sha256(path.read_bytes()).hexdigest()}  {path.name}\n"


def main():
    if DIST.resolve() != DIST:
        raise ValueError("Refusing a redirected output directory")
    DIST.mkdir(exist_ok=True)
    manifest = DIST / "SHA256SUMS"
    if manifest.exists() or manifest.is_symlink():
        raise FileExistsError("Move the previous release out of dist before creating another")
    skill = files_for(SKILL, SKILL_FILES)
    project = files_for(ROOT, PROJECT_FILES)
    if project["LICENSE"] != skill["LICENSE"]:
        raise ValueError("License copies differ")
    project.update({"skills/build-html-3d/" + k: v for k, v in skill.items()})
    checks = archive("build-html-3d", skill) + archive("measured-html-3d", project)
    with manifest.open("x", encoding="ascii", newline="\n") as out:
        out.write(checks)
    print(checks, end="")


if __name__ == "__main__":
    main()
