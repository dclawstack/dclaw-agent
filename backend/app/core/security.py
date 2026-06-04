"""Password hashing + JWT issuance/verification."""
from __future__ import annotations

import os
from datetime import datetime, timedelta, timezone
from typing import Any

from jose import JWTError, jwt
from passlib.context import CryptContext

_INSECURE_SECRETS = {"", "dev-insecure-change-me", "change-me", "changeme", "secret"}
# Treat anything other than an explicit dev/test opt-in as production. In a dev
# environment we fall back to a clearly-insecure secret so local boot works; in
# production a missing/insecure JWT_SECRET MUST fail fast rather than silently
# enabling token forgery.
_DEV_ENV = os.environ.get("APP_ENV", "").lower() in {"dev", "development", "local", "test"}


def _load_jwt_secret() -> str:
    secret = os.environ.get("JWT_SECRET", "")
    if secret.strip() in _INSECURE_SECRETS:
        if _DEV_ENV:
            return "dev-insecure-change-me"
        raise RuntimeError(
            "JWT_SECRET is unset or set to a known-insecure value. Set a strong, "
            "unique JWT_SECRET (or APP_ENV=dev for local development)."
        )
    return secret


JWT_SECRET = _load_jwt_secret()
JWT_ALGORITHM = "HS256"
JWT_EXPIRE_MINUTES = int(os.environ.get("JWT_EXPIRE_MINUTES", "1440"))

_pwd = CryptContext(schemes=["bcrypt"], deprecated="auto")


def hash_password(password: str) -> str:
    return _pwd.hash(password)


def verify_password(plain: str, hashed: str) -> bool:
    return _pwd.verify(plain, hashed)


def create_access_token(subject: str, extra: dict[str, Any] | None = None) -> str:
    now = datetime.now(timezone.utc)
    payload: dict[str, Any] = {
        "sub": subject,
        "iat": int(now.timestamp()),
        "exp": int((now + timedelta(minutes=JWT_EXPIRE_MINUTES)).timestamp()),
    }
    if extra:
        payload.update(extra)
    return jwt.encode(payload, JWT_SECRET, algorithm=JWT_ALGORITHM)


def decode_token(token: str) -> dict[str, Any] | None:
    try:
        return jwt.decode(token, JWT_SECRET, algorithms=[JWT_ALGORITHM])
    except JWTError:
        return None
