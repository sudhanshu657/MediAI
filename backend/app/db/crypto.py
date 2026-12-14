from functools import lru_cache
from pathlib import Path
from cryptography.fernet import Fernet
from sqlalchemy import Text
from sqlalchemy.types import TypeDecorator

from app.config import get_settings


@lru_cache
def get_fernet() -> Fernet:
    """Return a Fernet cipher using ENCRYPTION_KEY from env, or a local persisted key for dev."""
    settings = get_settings()
    if settings.encryption_key.strip():
        return Fernet(settings.encryption_key.strip().encode("utf-8"))

    key_file = Path(settings.upload_dir).parent / ".fernet.key"
    key_file.parent.mkdir(parents=True, exist_ok=True)
    if key_file.exists():
        key = key_file.read_bytes().strip()
    else:
        key = Fernet.generate_key()
        key_file.write_bytes(key)
    return Fernet(key)


class EncryptedText(TypeDecorator):
    """SQLAlchemy column type that transparently encrypts health data at rest."""

    impl = Text
    cache_ok = True

    def process_bind_param(self, value: str | None, dialect) -> str | None:
        if value is None:
            return None
        return get_fernet().encrypt(value.encode("utf-8")).decode("utf-8")

    def process_result_value(self, value: str | None, dialect) -> str | None:
        if value is None:
            return None
        return get_fernet().decrypt(value.encode("utf-8")).decode("utf-8")
