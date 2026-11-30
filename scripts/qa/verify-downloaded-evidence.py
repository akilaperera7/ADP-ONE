#!/usr/bin/env python3
"""Read-only, offline verification of a retrieved synthetic CI artifact ZIP.

Usage: python3 scripts/qa/verify-downloaded-evidence.py ARTIFACT.zip APPROVED_SHA ARTIFACT_SHA256
Supply the independently retrieved GitHub artifact digest (sha256: prefix optional).
No archive extraction, provider requests, deployment, or automatic acceptance.
"""
import hashlib
import json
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


def verify_archive(evidence, archive_name, checksums, expected, revision=None):
    with evidence.open(archive_name) as stream:
        require(digest(stream) == checksums[archive_name], "archive digest mismatch: " + archive_name)
    seen = set()
    with evidence.open(archive_name) as stream, tarfile.open(fileobj=stream, mode="r|gz") as archive:
        for member in archive:
            path = pathlib.PurePosixPath(member.name)
            require(not path.is_absolute() and ".." not in path.parts, "unsafe tar path")
            if member.isdir():
                continue
            name = path.as_posix()
            require(member.isfile(), "unsupported non-regular tar entry: " + name)
            require(name in expected and name not in seen, "unexpected or duplicate archive file: " + name)
            seen.add(name)
            with archive.extractfile(member) as content:
                if revision is not None and name == "dist/client/staging-revision.txt":
                    value = content.read()
                    require(value.decode().strip() == revision, "archived revision mismatch")
                    actual = hashlib.sha256(value).hexdigest()
                else:
                    actual = digest(content)
            require(actual == expected[name], "archived file digest mismatch: " + name)
    require(seen == set(expected), "archive file inventory differs from manifest: " + archive_name)
    if revision is not None:
        require("dist/client/staging-revision.txt" in seen, "archived revision marker absent")
    return len(seen)


def verify_migrations(evidence):
    source = manifest(evidence.read("staging-migrations.sha256").decode())
    paths = sorted(source)
    require(len(paths) == 21 and all(
        re.fullmatch(rf"drizzle/{index:04d}_[^/]+\.sql", path)
        for index, path in enumerate(paths)
    ), "unexpected migration source inventory")
    ledger = json.loads(evidence.read("staging-migrations-ledger.json"))
    require(len(ledger) == 1 and ledger[0]["success"] is True, "migration ledger query failed")
    rows = ledger[0]["results"]
    require([row["name"] for row in rows] == [path.split("/")[-1] for path in paths],
            "migration ledger differs from ordered source inventory")
    require(all(type(row["id"]) is int and (i == 0 or row["id"] > rows[i-1]["id"])
                and isinstance(row["applied_at"], str) and row["applied_at"].strip()
                for i, row in enumerate(rows)), "invalid migration ledger metadata")
    require("no migrations to apply" in evidence.read("staging-migrations-list.log").decode().lower(),
            "missing zero-pending migration evidence")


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
        dist_archive = "adp-staging-dist.tar.gz"
        package_archive = "adp-worker-package.tar.gz"
        checksums = manifest(evidence.read("staging-archive.sha256").decode())
        require(set(checksums) == {dist_archive, package_archive}, "unexpected archive manifest")
        expected = manifest(evidence.read("staging-dist.sha256").decode())
        require(all(name.startswith("dist/") for name in expected), "dist manifest path outside dist")
        package = {}
        for name, checksum in manifest(evidence.read("staging-package.sha256").decode()).items():
            normalized = pathlib.PurePosixPath(name).as_posix()
            require(normalized != "." and normalized not in package, "duplicate or invalid package path")
            package[normalized] = checksum
        dist_count = verify_archive(evidence, dist_archive, checksums, expected, expected_revision)
        package_count = verify_archive(evidence, package_archive, checksums, package)
        verify_migrations(evidence)
    print(f"PASS retrieved ZIP, both archives, {dist_count} dist and {package_count} package file digests, and ordered migration ledger; revision {expected_revision}")


if __name__ == "__main__":
    require(len(sys.argv) == 4, __doc__)
    verify(*sys.argv[1:])
