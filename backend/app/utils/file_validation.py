from pathlib import Path

ALLOWED_MIME_TYPES: dict[str, str] = {
    "application/pdf": ".pdf",
    "image/jpeg": ".jpg",
    "image/jpg": ".jpg",
    "image/png": ".png",
}

ALLOWED_EXTENSIONS: set[str] = {".pdf", ".jpg", ".jpeg", ".png"}


def is_allowed_extension(filename: str) -> bool:
    return Path(filename).suffix.lower() in ALLOWED_EXTENSIONS


def has_valid_magic_bytes(raw_bytes: bytes, mime_type: str) -> bool:
    """Verify file header magic bytes match the declared PDF/image MIME type."""
    if len(raw_bytes) < 4:
        return False

    if mime_type == "application/pdf":
        return raw_bytes[:4] == b"%PDF"

    if mime_type in {"image/jpeg", "image/jpg"}:
        return raw_bytes[:3] == b"\xff\xd8\xff"

    if mime_type == "image/png":
        return raw_bytes[:4] == b"\x89PNG"

    return False
