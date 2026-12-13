#!/usr/bin/env python3
"""Verify local player media, upload approved variants to COS, and prepare PG import SQL.

The generated SQL contains private member phone numbers. It is written under the
Git-ignored .local/players-import directory with mode 0600 and is never printed.
"""

from __future__ import annotations

import argparse
import csv
import hashlib
import io
import json
import os
from pathlib import Path

from PIL import Image
from qcloud_cos import CosConfig, CosS3Client


ROOT = Path(__file__).resolve().parents[2]
MANIFEST_PATH = ROOT / ".local/players-import/manifest.json"
CREDENTIALS_PATH = ROOT / "private-config/tencentcloud.credentials.env"
SQL_PATH = ROOT / ".local/players-import/players-import.sql"
DEFAULT_BUCKET = "cbf1488-media-1527687074"


def load_env_file(path: Path) -> dict[str, str]:
    values: dict[str, str] = {}
    for line in path.read_text().splitlines():
        line = line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        name, value = line.split("=", 1)
        values[name.strip()] = value.strip().strip("\"'")
    return values


def sha256_file(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as stream:
        for chunk in iter(lambda: stream.read(1024 * 1024), b""):
            digest.update(chunk)
    return digest.hexdigest()


def deterministic_id(prefix: str, value: str) -> str:
    return f"{prefix}_{hashlib.sha256(value.encode()).hexdigest()[:24]}"


def csv_block(rows: list[tuple[object, ...]]) -> str:
    buffer = io.StringIO(newline="")
    # Quote empty strings explicitly; otherwise PostgreSQL CSV COPY interprets
    # an unquoted empty field as NULL, which violates members.position NOT NULL.
    writer = csv.writer(buffer, lineterminator="\n", quoting=csv.QUOTE_ALL)
    writer.writerows(rows)
    return buffer.getvalue()


def make_copy(table: str, columns: str, rows: list[tuple[object, ...]]) -> str:
    return f"COPY {table} ({columns}) FROM STDIN WITH (FORMAT csv);\n{csv_block(rows)}\\.\n"


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--upload", action="store_true", help="Upload the approved player photo variants to COS")
    parser.add_argument("--prepare-only", action="store_true", help="Prepare the private PostgreSQL import SQL without uploading")
    parser.add_argument("--bucket", default=DEFAULT_BUCKET)
    args = parser.parse_args()

    manifest = json.loads(MANIFEST_PATH.read_text())
    players = manifest["players"]
    credentials = load_env_file(CREDENTIALS_PATH)
    cos = CosS3Client(CosConfig(
        Region=credentials["TENCENTCLOUD_REGION"],
        SecretId=credentials["TENCENTCLOUD_SECRETID"],
        SecretKey=credentials["TENCENTCLOUD_SECRETKEY"],
        Token=credentials.get("TENCENTCLOUD_SESSIONTOKEN") or None,
        Scheme="https",
    ))

    member_rows = []
    asset_rows: dict[str, tuple[object, ...]] = {}
    media_rows: dict[str, tuple[object, ...]] = {}
    objects: list[tuple[Path, str, str, str, int, str]] = []

    for member_order, player in enumerate(players):
        member_id = player["id"]
        # Opaque path segment avoids publishing a person's name or phone in object keys.
        member_key = hashlib.sha256(member_id.encode()).hexdigest()[:20]
        member_rows.append((
            member_id, player["name"], str(player["number"]), player["phone"],
            "", "", member_order, True,
        ))

        avatar_id = None
        gallery_rows = []
        for photo_order, source in enumerate(player["sources"], start=1):
            source_path = ROOT / source["path"]
            if not source_path.is_file() or sha256_file(source_path) != source["sha256"]:
                raise RuntimeError("A source photo is missing or has changed; no upload was started.")

            variant_asset_ids: dict[str, str] = {}
            is_avatar_source = source["sha256"] == player["avatarSource"]
            for role, variant in source["variants"].items():
                local_path = ROOT / variant["path"]
                if not local_path.is_file():
                    raise RuntimeError("A processed photo variant is missing; no upload was started.")
                if local_path.stat().st_size != int(variant["bytes"]):
                    raise RuntimeError("A processed photo size differs from its manifest; no upload was started.")
                if sha256_file(local_path) != variant["sha256"]:
                    raise RuntimeError("A processed photo checksum differs from its manifest; no upload was started.")
                with Image.open(local_path) as image:
                    image.verify()

                if role == "avatar":
                    object_key = f"members/{member_key}/avatar/{source['sha256'][:16]}.jpg"
                else:
                    object_key = f"members/{member_key}/gallery/{photo_order:02d}-{role}-{source['sha256'][:16]}.jpg"
                asset_id = deterministic_id("cos", f"{args.bucket}/{object_key}")
                variant_asset_ids[role] = asset_id
                asset_rows[asset_id] = (
                    asset_id, args.bucket, object_key, "image", "image/jpeg",
                    int(variant["bytes"]), variant["sha256"],
                )
                objects.append((local_path, object_key, variant["sha256"], "image/jpeg", int(variant["bytes"]), asset_id))
                if is_avatar_source and role == "avatar":
                    avatar_id = asset_id

            if "display" not in variant_asset_ids or "thumb" not in variant_asset_ids:
                raise RuntimeError("A gallery photo is missing a display or thumbnail variant.")
            gallery_id = deterministic_id("member_media", f"{member_id}/gallery/{source['sha256']}")
            gallery_rows.append((
                gallery_id, member_id, variant_asset_ids["display"],
                variant_asset_ids["thumb"], "gallery", photo_order,
                f"个人照片 {photo_order:02d}",
            ))

        if not avatar_id:
            raise RuntimeError("A confirmed roster member has no selected avatar.")
        avatar_media_id = deterministic_id("member_media", f"{member_id}/avatar")
        media_rows[avatar_media_id] = (
            avatar_media_id, member_id, avatar_id, avatar_id,
            "avatar", 0, None,
        )
        for row in gallery_rows:
            media_rows[row[0]] = row

    if args.upload:
        for index, (local_path, object_key, checksum, content_type, size, _asset_id) in enumerate(objects, start=1):
            cos.put_object_from_local_file(
                Bucket=args.bucket,
                LocalFilePath=str(local_path),
                Key=object_key,
                EnableMD5=True,
                ContentType=content_type,
                CacheControl="public, max-age=31536000, immutable",
            )
            head = cos.head_object(Bucket=args.bucket, Key=object_key)
            if int(head.get("Content-Length", -1)) != size:
                raise RuntimeError("COS size verification failed; database import SQL was not generated.")
            if index % 25 == 0 or index == len(objects):
                print(f"COS upload verified: {index}/{len(objects)}")
    elif not args.prepare_only:
        print(f"Dry run verified {len(players)} members and {len(objects)} photo variants; pass --upload to upload.")
        return

    sql = [
        "\\set ON_ERROR_STOP on\nBEGIN;\n",
        "CREATE TEMP TABLE import_members (id text, name text, number text, phone text, position text, bio text, sort_order integer, is_active boolean) ON COMMIT DROP;\n",
        make_copy("import_members", "id, name, number, phone, position, bio, sort_order, is_active", member_rows),
        "CREATE TEMP TABLE import_assets (id text, bucket text, object_key text, media_type text, content_type text, size_bytes bigint, checksum text) ON COMMIT DROP;\n",
        make_copy("import_assets", "id, bucket, object_key, media_type, content_type, size_bytes, checksum", list(asset_rows.values())),
        "CREATE TEMP TABLE import_member_media (id text, member_id text, asset_id text, thumbnail_asset_id text, role text, sort_order integer, title text) ON COMMIT DROP;\n",
        make_copy("import_member_media", "id, member_id, asset_id, thumbnail_asset_id, role, sort_order, title", list(media_rows.values())),
        """
INSERT INTO members (id, name, number, phone, position, bio, sort_order, is_active)
SELECT id, name, number, phone, position, bio, sort_order, is_active FROM import_members
ON CONFLICT (id) DO UPDATE SET
  name = EXCLUDED.name, number = EXCLUDED.number, phone = EXCLUDED.phone,
  position = EXCLUDED.position, bio = EXCLUDED.bio, sort_order = EXCLUDED.sort_order,
  is_active = EXCLUDED.is_active, updated_at = now();

INSERT INTO media_assets (id, bucket, object_key, media_type, content_type, size_bytes, checksum)
SELECT id, bucket, object_key, media_type, content_type, size_bytes, checksum FROM import_assets
ON CONFLICT (id) DO UPDATE SET
  bucket = EXCLUDED.bucket, object_key = EXCLUDED.object_key,
  media_type = EXCLUDED.media_type, content_type = EXCLUDED.content_type,
  size_bytes = EXCLUDED.size_bytes, checksum = EXCLUDED.checksum;

INSERT INTO member_media (id, member_id, asset_id, thumbnail_asset_id, role, sort_order, title)
SELECT id, member_id, asset_id, thumbnail_asset_id, role, sort_order, title FROM import_member_media
ON CONFLICT (id) DO UPDATE SET
  member_id = EXCLUDED.member_id, asset_id = EXCLUDED.asset_id,
  thumbnail_asset_id = EXCLUDED.thumbnail_asset_id, role = EXCLUDED.role,
  sort_order = EXCLUDED.sort_order, title = EXCLUDED.title;

COMMIT;
""",
    ]
    SQL_PATH.parent.mkdir(parents=True, exist_ok=True)
    fd = os.open(SQL_PATH, os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600)
    with os.fdopen(fd, "w") as output:
        output.write("".join(sql))
    os.chmod(SQL_PATH, 0o600)
    if args.upload:
        print(f"Uploaded and verified {len(objects)} COS objects for {len(players)} members.")
    else:
        print(f"Prepared PostgreSQL import for {len(players)} members and {len(objects)} existing COS objects.")
    print("PostgreSQL import SQL prepared in the Git-ignored .local directory.")


if __name__ == "__main__":
    main()
