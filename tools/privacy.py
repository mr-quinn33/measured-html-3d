"""Local preflight for this project's public files. Never print matched text."""

import argparse
import re
import subprocess
import sys
from pathlib import PurePosixPath
from urllib.parse import unquote

PRIVATE_NAME = re.compile(
    r"(^|/)(?:\.env(?:\..*)?|\.npmrc|\.pypirc|\.netrc|_netrc|\.git-credentials|"
    r"id_(?:rsa|dsa|ed25519|ecdsa)(?:\.pub)?|credentials(?:\.json)?|"
    r"secrets?(?:\.(?:json|toml|ya?ml))?|[^/]+\.(?:key|p12|pfx|pem|kdbx))$|"
    r"(^|/)(?:proof|dist|\.ssh|\.aws|\.codex|\.idea|\.vscode|node_modules)/",
    re.I,
)
EMAIL = re.compile(r"[\w.+-]+@[\w.-]+\.[a-z]{2,}", re.I)
RULES = {
    "absolute path": re.compile(
        r"(?<![\w])(?:[a-z]:[\\/]|\\\\[\w.-]+\\[\w$.-]+)|"
        r"(?<![\w./])/(?:users|home|private|root|tmp|volumes|mnt|workspace|opt|var|etc|srv|usr)/"
        r"|file:/{2,}(?=[a-z0-9])", re.I),
    "private key": re.compile(r"-{4,}BEGIN [A-Z0-9 ]*PRIVATE KEY-{4,}"),
    "credential in URL": re.compile(r"\b[a-z][\w+.-]*://[^/\s<>]+@", re.I),
    "token format": re.compile(
        r"\b(?:gh[pousr]_[a-z0-9]{20,}|github_pat_[a-z0-9_]{20,}|"
        r"(?:AKIA|ASIA)[A-Z0-9]{16}|sk-[a-z0-9_-]{20,}|xox[baprs]-[\w-]{10,}|"
        r"AIza[\w-]{35}|eyJ[\w-]{8,}\.[\w-]{8,}\.[\w-]{8,})", re.I),
    "credential literal": re.compile(
        r"""(?:\b(?:api[-_]?key|access[-_]?key|secret[-_]?key|client[-_]?secret|"""
        r"""password|passwd|passphrase|secret|token)\b["']?\s*[:=]\s*["']?"""
        r"""|(?:bearer|basic)\s+)[\w+./~=-]{8,}""", re.I),
}


def inspect_text(text):
    # Also inspect URL-encoded filenames and paths. A shebang names a portable interpreter.
    text = unquote(text.removeprefix("#!/" + "usr/bin/env node\n"))
    for reason, pattern in RULES.items():
        if pattern.search(text):
            raise ValueError(reason)
    for address in EMAIL.findall(text.lower()):
        if not address.endswith("@users.noreply.github.com") and address not in (
            "noreply@github.com", "codex@openai.com"
        ):
            raise ValueError("non-public email address")


def inspect_file(name, data):
    if PRIVATE_NAME.search(name) or ".." in PurePosixPath(name).parts:
        raise ValueError("private or unsafe file name")
    inspect_text(name)
    if name.lower().endswith(".jpg"):
        # Release covers come from the browser. Reject EXIF, XMP, IPTC,
        # comments and appended files rather than silently stripping metadata.
        if (not data.startswith(b"\xff\xd8") or data.find(b"\xff\xd9") != len(data) - 2
                or re.search(rb"\xff[\xe1\xed\xfe]", data)):
            raise ValueError("review JPEG metadata or trailing content")
        return
    try:
        text = data.decode("utf-8-sig").replace("\r\n", "\n")
    except UnicodeDecodeError:
        raise ValueError("unreviewed binary format") from None
    if "\0" in text:
        raise ValueError("binary content")
    if name.lower().endswith((".html", ".htm")) and re.search(r"data:image/", text, re.I):
        raise ValueError("embedded reference in public demo")
    inspect_text(text)


def git(*args):
    return subprocess.check_output(["git", *args], stderr=subprocess.DEVNULL)


def inspect_git(mode):
    # Inspect the actual staged or committed bytes, never a checkout substituted for them.
    objects = {}
    commits = set()
    if mode == "staged":
        listings = [git("ls-files", "--stage", "-z")]
        for field in ("GIT_AUTHOR_IDENT", "GIT_COMMITTER_IDENT"):
            inspect_text(git("var", field).decode())
    else:
        if mode == "pre-push":
            tips = [line.split()[1] for line in sys.stdin if line.strip()]
            for tip in tips:
                if re.fullmatch("0+", tip):
                    continue
                if not re.fullmatch("[0-9a-f]{40,64}", tip):
                    raise ValueError("invalid push reference")
                if git("cat-file", "-t", tip).strip() == b"tag":
                    inspect_text(git("cat-file", "tag", tip).decode())
                commits.update(git("rev-list", tip + "^{commit}").splitlines())
        else:
            commits.update(git("rev-list", "--all").splitlines())
        listings = []
        trees = set()
        for oid in commits:
            raw = git("cat-file", "commit", oid)
            inspect_text(raw.decode())
            trees.add(raw.splitlines()[0].split()[1])
        for tree in trees:
            listings.append(git("ls-tree", "-rz", tree))
    for listing in listings:
        for row in listing.split(b"\0"):
            if not row:
                continue
            header, name = row.split(b"\t", 1)
            perms, kind, slot = header.split()
            if perms not in (b"100644", b"100755") or (mode == "staged" and slot != b"0"):
                raise ValueError("unexpected link or unmerged entry")
            oid = kind if mode == "staged" else slot
            objects.setdefault(oid, set()).add(name.decode())
    if objects:
        # One git process for all blobs. Process bytes in order, including binary JPEG data.
        packet = subprocess.check_output(["git", "cat-file", "--batch"],
                                         input=b"\n".join(objects) + b"\n",
                                         stderr=subprocess.DEVNULL)
        offset = 0
        for oid, names in objects.items():
            header = packet.index(b"\n", offset)
            actual, kind, size = packet[offset:header].split()
            if actual != oid or kind != b"blob":
                raise ValueError("unexpected Git object")
            offset = header + 1 + int(size)
            for name in names:
                try:
                    inspect_file(name, packet[header + 1:offset])
                except ValueError as error:
                    raise ValueError(f"blob {oid[:10].decode()} — {error}") from None
            offset += 1
    print(f"Privacy check passed ({mode}, {len(commits)} commits, {len(objects)} blobs)")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("mode", choices=("staged", "history", "pre-push"))
    try:
        inspect_git(parser.parse_args().mode)
    except (OSError, UnicodeError, subprocess.CalledProcessError):
        sys.exit("Privacy check could not read the full input. Review locally.")
    except ValueError as error:
        sys.exit(f"Privacy check blocked publication — {error}")
