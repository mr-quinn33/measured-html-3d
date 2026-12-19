"""Synthetic regression fixtures only. No access to credentials or the network."""
import unittest

from privacy import inspect_file, inspect_text


class PrivacyTests(unittest.TestCase):
    def test_private_locations(self):
        for value in (
            "X" + ":\\Sandbox\\demo", "X" + ":/Sandbox/demo", "X" + "%3A%2FSandbox",
            "/" + "home/test/demo", "/" + "Users/test/demo", "file:" + "///sandbox/path",
            "\\" * 2 + "server\\share", "person" + "@example.invalid",
        ):
            with self.assertRaises(ValueError):
                inspect_text(value)

    def test_credential_patterns_are_redacted(self):
        for value in (
            "password=" + "placeholder123",
            "gh" + "p_" + "a" * 32,
            "-----BEGIN " + "PRIVATE KEY-----",
            "https:" + "//user:placeholder" + "@host.invalid",
            "Bearer " + "placeholder123",
        ):
            with self.assertRaises(ValueError) as failure:
                inspect_text(value)
            self.assertNotIn(value, str(failure.exception))

    def test_local_artifacts_and_embedded_references(self):
        for path in ("proof/local.md", ".env.local", "keys/test.pem", "dist/archive.zip"):
            with self.assertRaises(ValueError):
                inspect_file(path, b"")
        with self.assertRaises(ValueError):
            inspect_file("demo.html", b"<img src='data:image/png;base64,AAAA'>")
        for data in (b"\xff\xd8\xff\xe1Exif\xff\xd9", b"\xff\xd8\xff\xd9more"):
            with self.assertRaises(ValueError):
                inspect_file("cover.jpg", data)
        with self.assertRaises(ValueError):
            inspect_file("unknown.bin", b"\x00")

    def test_public_examples(self):
        inspect_text("123+contributor" + "@users.noreply.github.com")
        inspect_text("https://example.org/project and docs/local.md")
        inspect_text("#!/" + "usr/bin/env node\nconsole.log(1)")
        inspect_file("README.zh-CN.md", "项目说明".encode())


if __name__ == "__main__":
    unittest.main()
