#!/usr/bin/env python3
"""Read-only, offline verification of a retrieved synthetic CI artifact ZIP.

Usage: python3 scripts/qa/verify-downloaded-evidence.py ARTIFACT.zip APPROVED_SHA ARTIFACT_SHA256
Supply the independently retrieved GitHub artifact digest (sha256: prefix optional).
No archive extraction, provider requests, deployment, or automatic acceptance.
"""
import hashlib
import pathlib
import re
import sys
import tarfile
import zipfile


def require(condition, message):
    if not condition:
        raise ValueError(message)


def digest(stream):
    result = hashlib.sha256()
    for chunk in iter(lambda: stream.read(1024 * 1024), b""):
        result.update(chunk)
    return result.hexdigest()


def manifest(text):
    rows = {}
    for line in text.splitlines():
        match = re.fullmatch(r"([0-9a-f]{64}) [ *](.+)", line)
        require(match is not None, "malformed SHA-256 manifest line")
        checksum, name = match.groups()
        path = pathlib.PurePosixPath(name)
        require(not path.is_absolute() and ".." not in path.parts, "unsafe manifest path")
        require(name not in rows, "duplicate manifest path: " + name)
        rows[name] = checksum
    require(bool(rows), "empty checksum manifest")
    return rows


def verify(zip_path, expected_revision, expected_zip_digest):
    require(re.fullmatch(r"[0-9a-f]{40}", expected_revision), "expected full approved Git SHA")
    expected_zip_digest = expected_zip_digest.removeprefix("sha256:")
    require(re.fullmatch(r"[0-9a-f]{64}", expected_zip_digest), "expected independently obtained artifact SHA-256")
    with open(zip_path, "rb") as stream:
        require(digest(stream) == expected_zip_digest, "retrieved ZIP digest mismatch")
    with zipfile.ZipFile(zip_path) as evidence:
        names = evidence.namelist()
        require(len(names) == len(set(names)), "duplicate ZIP entry")
        require(evidence.testzip() is None, "ZIP CRC check failed")
        for marker in ("revision.txt", "staging-revision.txt"):
            require(evidence.read(marker).decode().strip() == expected_revision, marker + " revision mismatch")
        archive_name = "adp-staging-dist.tar.gz"
        archive_manifest = manifest(evidence.read("staging-archive.sha256").decode())
        require(set(archive_manifest) == {archive_name}, "unexpected archive manifest")
        with evidence.open(archive_name) as stream:
            require(digest(stream) == archive_manifest[archive_name], "retrieved dist archive digest mismatch")
        expected = manifest(evidence.read("staging-dist.sha256").decode())
        require(all(name.startswith("dist/") for name in expected), "dist manifest path outside dist")
        package = manifest(evidence.read("staging-package.sha256").decode())
        seen = set()
        with evidence.open(archive_name) as stream, tarfile.open(fileobj=stream, mode="r|gz") as archive:
            for member in archive:
                name = member.name
                path = pathlib.PurePosixPath(name)
                require(not path.is_absolute() and ".." not in path.parts and path.parts and path.parts[0] == "dist", "unsafe tar path")
                if member.isdir():
                    continue
                require(member.isfile(), "unsupported non-regular tar entry: " + name)
                require(name in expected and name not in seen, "unexpected or duplicate archive file: " + name)
                seen.add(name)
                with archive.extractfile(member) as content:
                    if name == "dist/client/staging-revision.txt":
                        value = content.read()
                        require(value.decode().strip() == expected_revision, "archived revision mismatch")
                        actual = hashlib.sha256(value).hexdigest()
                    else:
                        actual = digest(content)
                require(actual == expected[name], "archived file digest mismatch: " + name)
        require(seen == set(expected), "archive file inventory differs from dist manifest")
        require("dist/client/staging-revision.txt" in seen, "archived revision marker absent")
    print("PASS retrieved ZIP, actual dist archive and all " + str(len(seen)) + " dist file digests; revision " + expected_revision)
    print("Dry-run package manifest retained (" + str(len(package)) + " entries); package bytes not independently retained or verified.")


if __name__ == "__main__":
    require(len(sys.argv) == 4, __doc__)
    verify(*sys.argv[1:])
